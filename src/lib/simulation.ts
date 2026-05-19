import type { Order, Schedule, ShiftCol, SimulationSnapshot } from "../components/DataGrid";

export type SimulationMode = "balance" | "ontime" | "minimal";

export interface SimulationWeights {
  utilization: number;
  ontime: number;
  wip: number;
}

export interface SimulationCandidate {
  id: string;
  name: string;
  mode: SimulationMode;
  schedule: Schedule;
  changedCells: string[];
  score: number;
  metrics: {
    utilization: number;
    ontime: number;
    overloadCount: number;
    changedTaskCount: number;
  };
  explanations: string[];
  warnings: string[];
}

const PROCESS_ROUTE = ["SMT-B", "SMT-T", "AI", "MI", "老化", "测试"];
const SHIFT_HOURS = 10;

function cloneSchedule(schedule: Schedule): Schedule {
  const next: Schedule = {};
  Object.entries(schedule).forEach(([orderId, row]) => {
    next[orderId] = { ...row };
  });
  return next;
}

function processRank(process: string) {
  const idx = PROCESS_ROUTE.indexOf(process);
  return idx >= 0 ? idx : PROCESS_ROUTE.length;
}

function cellKey(orderId: string, shiftKey: string) {
  return `${orderId}::${shiftKey}`;
}

function getShiftIndex(shiftCols: ShiftCol[], date: string) {
  const idx = shiftCols.findIndex(col => col.date >= date);
  return Math.max(0, idx);
}

function getOrderSpan(schedule: Schedule, shiftCols: ShiftCol[], orderId: string) {
  const cols = Object.entries(schedule[orderId] || {})
    .filter(([, qty]) => qty > 0)
    .map(([key]) => shiftCols.findIndex(col => col.key === key))
    .filter(idx => idx >= 0)
    .sort((a, b) => a - b);
  if (cols.length === 0) return null;
  return { start: cols[0], end: cols[cols.length - 1] };
}

function getLoad(schedule: Schedule, orders: Order[], shiftCols: ShiftCol[]) {
  const orderById = new Map(orders.map(o => [o.id, o]));
  const load: Record<string, number> = {};
  Object.entries(schedule).forEach(([orderId, row]) => {
    const order = orderById.get(orderId);
    if (!order) return;
    Object.entries(row).forEach(([shiftKey, qty]) => {
      const key = `${order.workCenter}::${shiftKey}`;
      load[key] = (load[key] || 0) + qty;
    });
  });
  return load;
}

function scheduleForward(
  schedule: Schedule,
  load: Record<string, number>,
  snapshot: SimulationSnapshot,
  order: Order,
  startCol: number,
  respectCapacity: boolean,
) {
  schedule[order.id] = {};
  let remaining = Math.max(0, order.remainingQty);
  const perShift = Math.max(1, Math.round(order.uph * SHIFT_HOURS));
  let endCol = startCol;

  for (let col = startCol; col < snapshot.shiftCols.length && remaining > 0; col++) {
    const shift = snapshot.shiftCols[col];
    const loadKey = `${order.workCenter}::${shift.key}`;
    const capacity = snapshot.wcCapacity[order.workCenter] || 2000;
    const available = respectCapacity ? Math.max(0, capacity - (load[loadKey] || 0)) : perShift;
    const qty = Math.min(remaining, Math.max(0, Math.min(perShift, available || perShift)));
    if (qty <= 0 && respectCapacity) continue;
    schedule[order.id][shift.key] = qty;
    load[loadKey] = (load[loadKey] || 0) + qty;
    remaining -= qty;
    endCol = col;
  }

  return { endCol, overflow: remaining > 0 };
}

function scoreMetrics(metrics: SimulationCandidate["metrics"], weights: SimulationWeights) {
  const utilizationScore = Math.min(100, metrics.utilization);
  const ontimeScore = metrics.ontime;
  const overloadPenalty = metrics.overloadCount * 4;
  const changePenalty = Math.min(20, metrics.changedTaskCount * 0.8);
  return Math.round(
    utilizationScore * (weights.utilization / 100) +
    ontimeScore * (weights.ontime / 100) +
    (100 - changePenalty) * (weights.wip / 100) -
    overloadPenalty,
  );
}

export function calculateMetrics(snapshot: SimulationSnapshot, schedule: Schedule) {
  const load = getLoad(schedule, snapshot.orders, snapshot.shiftCols);
  let totalScheduled = 0;
  let totalCapacity = 0;
  let overloadCount = 0;

  const wcSet = new Set(snapshot.orders.map(o => o.workCenter));
  wcSet.forEach(wc => {
    totalCapacity += (snapshot.wcCapacity[wc] || 2000) * snapshot.shiftCols.length;
  });

  Object.values(schedule).forEach(row => {
    Object.values(row).forEach(qty => { totalScheduled += qty; });
  });

  Object.entries(load).forEach(([key, qty]) => {
    const wc = key.split("::")[0];
    if (qty > (snapshot.wcCapacity[wc] || 2000)) overloadCount += 1;
  });

  let ontimeCount = 0;
  snapshot.orders.forEach(order => {
    const span = getOrderSpan(schedule, snapshot.shiftCols, order.id);
    if (!span || snapshot.shiftCols[span.end]?.date <= order.promiseShipDate) ontimeCount += 1;
  });

  return {
    utilization: totalCapacity > 0 ? Math.round((totalScheduled / totalCapacity) * 1000) / 10 : 0,
    ontime: snapshot.orders.length > 0 ? Math.round((ontimeCount / snapshot.orders.length) * 1000) / 10 : 0,
    overloadCount,
    changedTaskCount: 0,
  };
}

function diffSchedules(before: Schedule, after: Schedule) {
  const keys = new Set<string>();
  Object.entries(before).forEach(([orderId, row]) => {
    Object.keys(row).forEach(shiftKey => keys.add(cellKey(orderId, shiftKey)));
  });
  Object.entries(after).forEach(([orderId, row]) => {
    Object.keys(row).forEach(shiftKey => keys.add(cellKey(orderId, shiftKey)));
  });
  return Array.from(keys).filter(key => {
    const [orderId, shiftKey] = key.split("::");
    return (before[orderId]?.[shiftKey] || 0) !== (after[orderId]?.[shiftKey] || 0);
  });
}

function buildCandidate(snapshot: SimulationSnapshot, weights: SimulationWeights, mode: SimulationMode): SimulationCandidate {
  const next = cloneSchedule(snapshot.schedule);
  const locked = new Set(snapshot.lockedRowIds);
  const load = getLoad(next, snapshot.orders.filter(o => locked.has(o.id)), snapshot.shiftCols);
  const warnings: string[] = [];

  snapshot.orders.forEach(order => {
    if (!locked.has(order.id)) next[order.id] = {};
  });

  const groups = Array.from(
    snapshot.orders.reduce((map, order) => {
      const arr = map.get(order.taskNo) || [];
      arr.push(order);
      map.set(order.taskNo, arr);
      return map;
    }, new Map<string, Order[]>()),
  );

  groups.sort(([, a], [, b]) => {
    const dueA = a[0]?.promiseShipDate || "";
    const dueB = b[0]?.promiseShipDate || "";
    return mode === "ontime" ? dueA.localeCompare(dueB) : a[0]?.taskNo.localeCompare(b[0]?.taskNo || "") || 0;
  });

  groups.forEach(([, chain]) => {
    const sorted = [...chain].sort((a, b) => processRank(a.process) - processRank(b.process));
    let cursor = getShiftIndex(snapshot.shiftCols, sorted[0]?.readyDate || snapshot.shiftCols[0].date);
    sorted.forEach(order => {
      if (locked.has(order.id)) {
        const span = getOrderSpan(snapshot.schedule, snapshot.shiftCols, order.id);
        cursor = span ? span.end + 1 : cursor;
        return;
      }
      const currentSpan = getOrderSpan(snapshot.schedule, snapshot.shiftCols, order.id);
      const startCol = mode === "minimal" && currentSpan ? currentSpan.start : cursor;
      const result = scheduleForward(next, load, snapshot, order, startCol, mode === "balance");
      if (result.overflow) warnings.push(`${order.batchNo} 未能在可视周期内排完`);
      cursor = result.endCol + 1;
    });
  });

  const changedCells = diffSchedules(snapshot.schedule, next);
  const metrics = {
    ...calculateMetrics(snapshot, next),
    changedTaskCount: new Set(changedCells.map(key => key.split("::")[0])).size,
  };
  const score = scoreMetrics(metrics, weights);
  const nameMap: Record<SimulationMode, string> = {
    balance: "方案A：均衡产能",
    ontime: "方案B：优先保交付",
    minimal: "方案C：最小扰动",
  };
  const explanations: Record<SimulationMode, string[]> = {
    balance: ["优先选择剩余产能更充足的班次", "目标是减少淡红色超产能单元格"],
    ontime: ["按承诺发运日期优先处理高风险批次", "目标是提升准交率"],
    minimal: ["尽量沿用当前任务开始班次", "目标是减少对人工排程的扰动"],
  };

  return {
    id: `${mode}-${Date.now()}`,
    name: nameMap[mode],
    mode,
    schedule: next,
    changedCells,
    score,
    metrics,
    explanations: explanations[mode],
    warnings,
  };
}

export function parseIntentFromText(text: string): SimulationMode | null {
  const lower = text.toLowerCase();
  if (/交付|准交|延期|ontime|due/.test(lower)) return "ontime";
  if (/均衡|产能|超产能|balance|load/.test(lower)) return "balance";
  if (/少动|最小|扰动|manual|minimal/.test(lower)) return "minimal";
  return null;
}

export function runSimulation(snapshot: SimulationSnapshot, weights: SimulationWeights, instruction: string) {
  const preferred = parseIntentFromText(instruction);
  const modes: SimulationMode[] = preferred
    ? [preferred, ...(["balance", "ontime", "minimal"] as SimulationMode[]).filter(mode => mode !== preferred)]
    : ["balance", "ontime", "minimal"];
  return modes.map(mode => buildCandidate(snapshot, weights, mode)).sort((a, b) => b.score - a.score);
}
