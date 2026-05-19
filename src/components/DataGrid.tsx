import { useState, useEffect, useMemo, useRef, useCallback } from "react";

// ─── Types ───────────────────────────────────────────────────────
export interface Order {
  id: string;
  workCenter: string;
  process: string;
  batchNo: string;
  taskNo: string;
  customer: string;
  productCode: string;
  productModel: string;
  productFullName: string;
  productDesc: string;
  readyDate: string;
  promiseShipDate: string;
  orderQty: number;
  completedQty: number;
  remainingQty: number;
  progress: number;
  uph: number;
  startTime: string;
  endTime: string;
  locked?: boolean;
  manual?: boolean;
  aiRecommended?: boolean;
}

export type Schedule = Record<string, Record<string, number>>; // orderId -> "date-shift" -> qty
export type ShiftCol = { date: string; shift: "白" | "晚"; key: string };
type CellCoord = { row: number; col: number };
type ToastType = "success" | "warning" | "info";
type Toast = { type: ToastType; message: string } | null;
type ShortcutGroup = {
  group: string;
  items: { keys: string; label: string }[];
};

export interface SimulationSnapshot {
  orders: Order[];
  schedule: Schedule;
  lockedRowIds: string[];
  manualCellKeys: string[];
  linkedCellKeys: string[];
  wcCapacity: Record<string, number>;
  shiftCols: ShiftCol[];
}

export interface SimulationApplyPayload {
  id: string;
  schedule: Schedule;
  changedCells: string[];
  name: string;
}

// ─── Mock Data ───────────────────────────────────────────────────
export const ORDERS: Order[] = [
  // ═══ MO240501: LED驱动板210W (华星光电) — SMT-B → SMT-T → AI → MI → 老化 → 测试 ═══
  { id: "1",  workCenter: "SMT-1线", process: "SMT-B", batchNo: "PB2405001-1", taskNo: "MO240501", customer: "华星光电", productCode: "PCB-DRV-210", productModel: "DRV-210W", productFullName: "LED恒流驱动板PCB-DRV-210W总成", productDesc: "210W LED驱动板B面贴片", readyDate: "2026-05-18", promiseShipDate: "2026-05-28", orderQty: 2400, completedQty: 2400, remainingQty: 0, progress: 100, uph: 180, startTime: "2026-05-19 08:00", endTime: "2026-05-19 21:20" },
  { id: "2",  workCenter: "SMT-1线", process: "SMT-T", batchNo: "PB2405001-2", taskNo: "MO240501", customer: "华星光电", productCode: "PCB-DRV-210", productModel: "DRV-210W", productFullName: "LED恒流驱动板PCB-DRV-210W总成", productDesc: "210W LED驱动板T面贴片", readyDate: "2026-05-18", promiseShipDate: "2026-05-28", orderQty: 2400, completedQty: 2400, remainingQty: 0, progress: 100, uph: 160, startTime: "2026-05-19 22:00", endTime: "2026-05-20 13:00" },
  { id: "3",  workCenter: "AI-1线",  process: "AI",    batchNo: "PB2405001-3", taskNo: "MO240501", customer: "华星光电", productCode: "PCB-DRV-210", productModel: "DRV-210W", productFullName: "LED恒流驱动板PCB-DRV-210W总成", productDesc: "210W LED驱动板AI插件", readyDate: "2026-05-18", promiseShipDate: "2026-05-28", orderQty: 2400, completedQty: 2400, remainingQty: 0, progress: 100, uph: 120, startTime: "2026-05-20 14:00", endTime: "2026-05-21 10:00" },
  { id: "4",  workCenter: "MI-2线",  process: "MI",    batchNo: "PB2405001-4", taskNo: "MO240501", customer: "华星光电", productCode: "PCB-DRV-210", productModel: "DRV-210W", productFullName: "LED恒流驱动板PCB-DRV-210W总成", productDesc: "210W LED驱动板MI手插", readyDate: "2026-05-18", promiseShipDate: "2026-05-28", orderQty: 2400, completedQty: 1680, remainingQty: 720, progress: 70, uph: 95, startTime: "2026-05-21 11:00", endTime: "2026-05-22 12:16" },
  { id: "5",  workCenter: "老化-1线", process: "老化",  batchNo: "PB2405001-5", taskNo: "MO240501", customer: "华星光电", productCode: "PCB-DRV-210", productModel: "DRV-210W", productFullName: "LED恒流驱动板PCB-DRV-210W总成", productDesc: "210W LED驱动板老化测试", readyDate: "2026-05-18", promiseShipDate: "2026-05-28", orderQty: 2400, completedQty: 0, remainingQty: 2400, progress: 0, uph: 200, startTime: "2026-05-22 14:00", endTime: "2026-05-23 02:00" },
  { id: "6",  workCenter: "测试-1线", process: "测试",  batchNo: "PB2405001-6", taskNo: "MO240501", customer: "华星光电", productCode: "PCB-DRV-210", productModel: "DRV-210W", productFullName: "LED恒流驱动板PCB-DRV-210W总成", productDesc: "210W LED驱动板功能测试", readyDate: "2026-05-18", promiseShipDate: "2026-05-28", orderQty: 2400, completedQty: 0, remainingQty: 2400, progress: 0, uph: 60, startTime: "2026-05-23 08:00", endTime: "2026-05-24 22:00" },

  // ═══ MO240502: 电源模块370W (创维RGB) — 全工序 ═══
  { id: "7",  workCenter: "SMT-3线", process: "SMT-B", batchNo: "PB2405002-1", taskNo: "MO240502", customer: "创维RGB", productCode: "PCB-PSU-370", productModel: "PSU-370W", productFullName: "开关电源模块PCB-PSU-370W", productDesc: "370W电源模块B面贴片", readyDate: "2026-05-19", promiseShipDate: "2026-05-29", orderQty: 3200, completedQty: 1920, remainingQty: 1280, progress: 60, uph: 125, startTime: "2026-05-19 08:00", endTime: "2026-05-20 09:36" },
  { id: "8",  workCenter: "SMT-3线", process: "SMT-T", batchNo: "PB2405002-2", taskNo: "MO240502", customer: "创维RGB", productCode: "PCB-PSU-370", productModel: "PSU-370W", productFullName: "开关电源模块PCB-PSU-370W", productDesc: "370W电源模块T面贴片", readyDate: "2026-05-19", promiseShipDate: "2026-05-29", orderQty: 3200, completedQty: 640, remainingQty: 2560, progress: 20, uph: 110, startTime: "2026-05-20 10:00", endTime: "2026-05-21 19:05" },
  { id: "9",  workCenter: "AI-2线",  process: "AI",    batchNo: "PB2405002-3", taskNo: "MO240502", customer: "创维RGB", productCode: "PCB-PSU-370", productModel: "PSU-370W", productFullName: "开关电源模块PCB-PSU-370W", productDesc: "370W电源模块AI插件", readyDate: "2026-05-19", promiseShipDate: "2026-05-29", orderQty: 3200, completedQty: 0, remainingQty: 3200, progress: 0, uph: 100, startTime: "2026-05-21 20:00", endTime: "2026-05-23 04:00" },
  { id: "10", workCenter: "MI-3线",  process: "MI",    batchNo: "PB2405002-4", taskNo: "MO240502", customer: "创维RGB", productCode: "PCB-PSU-370", productModel: "PSU-370W", productFullName: "开关电源模块PCB-PSU-370W", productDesc: "370W电源模块MI手插", readyDate: "2026-05-19", promiseShipDate: "2026-05-29", orderQty: 3200, completedQty: 0, remainingQty: 3200, progress: 0, uph: 80, startTime: "2026-05-23 08:00", endTime: "2026-05-25 08:00" },
  { id: "11", workCenter: "老化-2线", process: "老化",  batchNo: "PB2405002-5", taskNo: "MO240502", customer: "创维RGB", productCode: "PCB-PSU-370", productModel: "PSU-370W", productFullName: "开关电源模块PCB-PSU-370W", productDesc: "370W电源模块老化", readyDate: "2026-05-19", promiseShipDate: "2026-05-29", orderQty: 3200, completedQty: 0, remainingQty: 3200, progress: 0, uph: 160, startTime: "2026-05-25 10:00", endTime: "2026-05-26 06:00" },
  { id: "12", workCenter: "测试-2线", process: "测试",  batchNo: "PB2405002-6", taskNo: "MO240502", customer: "创维RGB", productCode: "PCB-PSU-370", productModel: "PSU-370W", productFullName: "开关电源模块PCB-PSU-370W", productDesc: "370W电源模块综合测试", readyDate: "2026-05-19", promiseShipDate: "2026-05-29", orderQty: 3200, completedQty: 0, remainingQty: 3200, progress: 0, uph: 45, startTime: "2026-05-26 08:00", endTime: "2026-05-29 07:07" },

  // ═══ MO240503: 控制板100W (TCL电子) — 全工序，承诺发运偏紧(27号发运但测试要到31号) ═══
  { id: "13", workCenter: "SMT-4线", process: "SMT-B", batchNo: "PB2405003-1", taskNo: "MO240503", customer: "TCL电子", productCode: "PCB-CTL-100", productModel: "CTL-100W", productFullName: "智能控制板PCB-CTL-100W", productDesc: "100W控制板B面贴片", readyDate: "2026-05-20", promiseShipDate: "2026-05-27", orderQty: 5000, completedQty: 0, remainingQty: 5000, progress: 0, uph: 200, startTime: "2026-05-21 08:00", endTime: "2026-05-22 09:00" },
  { id: "14", workCenter: "SMT-4线", process: "SMT-T", batchNo: "PB2405003-2", taskNo: "MO240503", customer: "TCL电子", productCode: "PCB-CTL-100", productModel: "CTL-100W", productFullName: "智能控制板PCB-CTL-100W", productDesc: "100W控制板T面贴片", readyDate: "2026-05-20", promiseShipDate: "2026-05-27", orderQty: 5000, completedQty: 0, remainingQty: 5000, progress: 0, uph: 180, startTime: "2026-05-22 10:00", endTime: "2026-05-23 13:47" },
  { id: "15", workCenter: "AI-1线",  process: "AI",    batchNo: "PB2405003-3", taskNo: "MO240503", customer: "TCL电子", productCode: "PCB-CTL-100", productModel: "CTL-100W", productFullName: "智能控制板PCB-CTL-100W", productDesc: "100W控制板AI插件", readyDate: "2026-05-20", promiseShipDate: "2026-05-27", orderQty: 5000, completedQty: 0, remainingQty: 5000, progress: 0, uph: 130, startTime: "2026-05-23 14:00", endTime: "2026-05-25 04:28" },
  { id: "16", workCenter: "MI-2线",  process: "MI",    batchNo: "PB2405003-4", taskNo: "MO240503", customer: "TCL电子", productCode: "PCB-CTL-100", productModel: "CTL-100W", productFullName: "智能控制板PCB-CTL-100W", productDesc: "100W控制板MI手插", readyDate: "2026-05-20", promiseShipDate: "2026-05-27", orderQty: 5000, completedQty: 0, remainingQty: 5000, progress: 0, uph: 90, startTime: "2026-05-25 08:00", endTime: "2026-05-27 15:33" },
  { id: "17", workCenter: "老化-1线", process: "老化",  batchNo: "PB2405003-5", taskNo: "MO240503", customer: "TCL电子", productCode: "PCB-CTL-100", productModel: "CTL-100W", productFullName: "智能控制板PCB-CTL-100W", productDesc: "100W控制板老化", readyDate: "2026-05-20", promiseShipDate: "2026-05-27", orderQty: 5000, completedQty: 0, remainingQty: 5000, progress: 0, uph: 250, startTime: "2026-05-27 16:00", endTime: "2026-05-28 12:00" },
  { id: "18", workCenter: "测试-1线", process: "测试",  batchNo: "PB2405003-6", taskNo: "MO240503", customer: "TCL电子", productCode: "PCB-CTL-100", productModel: "CTL-100W", productFullName: "智能控制板PCB-CTL-100W", productDesc: "100W控制板功能测试", readyDate: "2026-05-20", promiseShipDate: "2026-05-27", orderQty: 5000, completedQty: 0, remainingQty: 5000, progress: 0, uph: 55, startTime: "2026-05-28 14:00", endTime: "2026-05-31 22:54" },

  // ═══ MO240504: 逆变器板300W (阳光电源) — 全工序 ═══
  { id: "19", workCenter: "SMT-5线", process: "SMT-B", batchNo: "PB2405004-1", taskNo: "MO240504", customer: "阳光电源", productCode: "PCB-INV-300", productModel: "INV-300W", productFullName: "逆变器主控板PCB-INV-300W", productDesc: "300W逆变器板B面贴片", readyDate: "2026-05-19", promiseShipDate: "2026-05-26", orderQty: 1800, completedQty: 1800, remainingQty: 0, progress: 100, uph: 150, startTime: "2026-05-19 08:00", endTime: "2026-05-19 20:00" },
  { id: "20", workCenter: "SMT-5线", process: "SMT-T", batchNo: "PB2405004-2", taskNo: "MO240504", customer: "阳光电源", productCode: "PCB-INV-300", productModel: "INV-300W", productFullName: "逆变器主控板PCB-INV-300W", productDesc: "300W逆变器板T面贴片", readyDate: "2026-05-19", promiseShipDate: "2026-05-26", orderQty: 1800, completedQty: 900, remainingQty: 900, progress: 50, uph: 130, startTime: "2026-05-19 21:00", endTime: "2026-05-20 10:51" },
  { id: "21", workCenter: "AI-2线",  process: "AI",    batchNo: "PB2405004-3", taskNo: "MO240504", customer: "阳光电源", productCode: "PCB-INV-300", productModel: "INV-300W", productFullName: "逆变器主控板PCB-INV-300W", productDesc: "300W逆变器板AI插件", readyDate: "2026-05-19", promiseShipDate: "2026-05-26", orderQty: 1800, completedQty: 0, remainingQty: 1800, progress: 0, uph: 110, startTime: "2026-05-20 12:00", endTime: "2026-05-21 04:22" },
  { id: "22", workCenter: "MI-3线",  process: "MI",    batchNo: "PB2405004-4", taskNo: "MO240504", customer: "阳光电源", productCode: "PCB-INV-300", productModel: "INV-300W", productFullName: "逆变器主控板PCB-INV-300W", productDesc: "300W逆变器板MI手插", readyDate: "2026-05-19", promiseShipDate: "2026-05-26", orderQty: 1800, completedQty: 0, remainingQty: 1800, progress: 0, uph: 70, startTime: "2026-05-21 08:00", endTime: "2026-05-22 09:43" },
  { id: "23", workCenter: "老化-2线", process: "老化",  batchNo: "PB2405004-5", taskNo: "MO240504", customer: "阳光电源", productCode: "PCB-INV-300", productModel: "INV-300W", productFullName: "逆变器主控板PCB-INV-300W", productDesc: "300W逆变器板老化", readyDate: "2026-05-19", promiseShipDate: "2026-05-26", orderQty: 1800, completedQty: 0, remainingQty: 1800, progress: 0, uph: 180, startTime: "2026-05-22 10:00", endTime: "2026-05-22 20:00" },
  { id: "24", workCenter: "测试-2线", process: "测试",  batchNo: "PB2405004-6", taskNo: "MO240504", customer: "阳光电源", productCode: "PCB-INV-300", productModel: "INV-300W", productFullName: "逆变器主控板PCB-INV-300W", productDesc: "300W逆变器板综合测试", readyDate: "2026-05-19", promiseShipDate: "2026-05-26", orderQty: 1800, completedQty: 0, remainingQty: 1800, progress: 0, uph: 50, startTime: "2026-05-22 21:00", endTime: "2026-05-24 09:00" },
];

// Capacity per workCenter per shift (10h shift)
export const WC_CAPACITY: Record<string, number> = {
  "SMT-1线": 1800, "SMT-3线": 1600, "SMT-4线": 2000, "SMT-5线": 1500, "SMT-6线": 2200,
  "AI-1线": 1200, "AI-2线": 1100,
  "MI-2线": 950, "MI-3线": 700,
  "老化-1线": 2000, "老化-2线": 1600,
  "测试-1线": 600, "测试-2线": 450,
};

export const WORK_CENTER_OPTIONS = [
  "SMT-1线", "SMT-3线", "SMT-4线", "SMT-5线", "SMT-6线",
  "AI-1线", "AI-2线", "MI-2线", "MI-3线",
  "老化-1线", "老化-2线", "测试-1线", "测试-2线",
];

const WORK_CENTERS_BY_PROCESS: Record<string, string[]> = {
  "SMT-B": ["SMT-1线", "SMT-3线", "SMT-4线", "SMT-5线", "SMT-6线"],
  "SMT-T": ["SMT-1线", "SMT-3线", "SMT-4线", "SMT-5线", "SMT-6线"],
  AI: ["AI-1线", "AI-2线"],
  MI: ["MI-2线", "MI-3线"],
  老化: ["老化-1线", "老化-2线"],
  测试: ["测试-1线", "测试-2线"],
};

const PROCESS_ROUTE = ["SMT-B", "SMT-T", "AI", "MI", "老化", "测试"];
const SHIFT_HOURS = 10;

// Generate dates for one month starting 5/18
function getDates(start: string, days: number) {
  const result: string[] = [];
  const d = new Date(start);
  for (let i = 0; i < days; i++) {
    result.push(d.toISOString().slice(0, 10));
    d.setDate(d.getDate() + 1);
  }
  return result;
}

const DATES = getDates("2026-05-18", 30);

// Each date has 2 shifts: 白(day), 晚(night)
function getShiftCols() {
  const cols: ShiftCol[] = [];
  DATES.forEach(d => {
    cols.push({ date: d, shift: "白", key: `${d}-D` });
    cols.push({ date: d, shift: "晚", key: `${d}-N` });
  });
  return cols;
}
export const SHIFT_COLS = getShiftCols();

export function initSchedule(): Schedule {
  const s: Schedule = {};
  ORDERS.forEach(o => {
    s[o.id] = {};
    const perShift = Math.round(o.uph * 10);
    let remaining = o.remainingQty;
    const startDate = o.startTime.slice(0, 10);
    const startIdx = SHIFT_COLS.findIndex(c => c.date === startDate && (o.startTime.includes("20:00") ? c.shift === "晚" : c.shift === "白"));
    if (startIdx >= 0) {
      for (let i = startIdx; i < SHIFT_COLS.length && remaining > 0; i++) {
        const qty = Math.min(remaining, perShift);
        s[o.id][SHIFT_COLS[i].key] = qty;
        remaining -= qty;
      }
    }
  });
  return s;
}

export function createInitialSimulationSnapshot(): SimulationSnapshot {
  return {
    orders: ORDERS,
    schedule: initSchedule(),
    lockedRowIds: ORDERS.filter(o => o.locked).map(o => o.id),
    manualCellKeys: ORDERS.filter(o => o.manual).map(o => o.id),
    linkedCellKeys: [],
    wcCapacity: WC_CAPACITY,
    shiftCols: SHIFT_COLS,
  };
}

// ─── Helpers ─────────────────────────────────────────────────────
function formatShortDate(d: string) {
  const dt = new Date(d);
  return `${dt.getMonth() + 1}/${dt.getDate()}`;
}
function getWeekday(d: string) {
  return ["日", "一", "二", "三", "四", "五", "六"][new Date(d).getDay()];
}

function getSelectionRect(start: CellCoord, end: CellCoord) {
  return { minRow: Math.min(start.row, end.row), maxRow: Math.max(start.row, end.row), minCol: Math.min(start.col, end.col), maxCol: Math.max(start.col, end.col) };
}
function isCellInSel(row: number, col: number, sel: { minRow: number; maxRow: number; minCol: number; maxCol: number } | null) {
  if (!sel) return false;
  return row >= sel.minRow && row <= sel.maxRow && col >= sel.minCol && col <= sel.maxCol;
}

function getCompatibleWorkCenters(process: string, current: string) {
  const base = WORK_CENTERS_BY_PROCESS[process] || WORK_CENTER_OPTIONS;
  return base.includes(current) ? base : [current, ...base];
}

function cloneSchedule(schedule: Schedule): Schedule {
  const next: Schedule = {};
  Object.entries(schedule).forEach(([orderId, row]) => {
    next[orderId] = { ...row };
  });
  return next;
}

function cellKey(orderId: string, shiftKey: string) {
  return `${orderId}::${shiftKey}`;
}

function getProcessRank(process: string) {
  const idx = PROCESS_ROUTE.indexOf(process);
  return idx >= 0 ? idx : PROCESS_ROUTE.length;
}

function getOrderShiftSpan(schedule: Schedule, orderId: string) {
  const keys = schedule[orderId] || {};
  const cols = Object.entries(keys)
    .filter(([, qty]) => qty > 0)
    .map(([key]) => SHIFT_COLS.findIndex(col => col.key === key))
    .filter(idx => idx >= 0)
    .sort((a, b) => a - b);
  if (cols.length === 0) return null;
  return { startCol: cols[0], endCol: cols[cols.length - 1] };
}

function clearOrderSchedule(sched: Schedule, orderId: string) {
  sched[orderId] = {};
}

function scheduleOrderForward(sched: Schedule, order: Order, startCol: number) {
  clearOrderSchedule(sched, order.id);
  let remaining = Math.max(0, order.remainingQty);
  const perShift = Math.max(1, Math.round(order.uph * SHIFT_HOURS));
  let endCol = Math.max(0, startCol);
  for (let col = Math.max(0, startCol); col < SHIFT_COLS.length && remaining > 0; col++) {
    const qty = Math.min(remaining, perShift);
    sched[order.id][SHIFT_COLS[col].key] = qty;
    remaining -= qty;
    endCol = col;
  }
  return { startCol: Math.max(0, startCol), endCol, overflow: remaining > 0 };
}

function scheduleOrderBackward(sched: Schedule, order: Order, endCol: number) {
  clearOrderSchedule(sched, order.id);
  let remaining = Math.max(0, order.remainingQty);
  const perShift = Math.max(1, Math.round(order.uph * SHIFT_HOURS));
  let startCol = Math.max(0, endCol);
  for (let col = Math.min(SHIFT_COLS.length - 1, endCol); col >= 0 && remaining > 0; col--) {
    const qty = Math.min(remaining, perShift);
    sched[order.id][SHIFT_COLS[col].key] = qty;
    remaining -= qty;
    startCol = col;
  }
  return { startCol, endCol: Math.min(SHIFT_COLS.length - 1, endCol), overflow: remaining > 0 };
}


// ─── Component ───────────────────────────────────────────────────
interface Filters { workCenter: string; process: string; batchNo: string; productModel: string; readyDateFrom: string; readyDateTo: string; keyword: string; }

export default function DataGrid({
  filters,
  onSimulationSnapshot,
  simulationApply,
  onSimulationApplied,
}: {
  filters?: Filters;
  onSimulationSnapshot?: (snapshot: SimulationSnapshot) => void;
  simulationApply?: SimulationApplyPayload | null;
  onSimulationApplied?: () => void;
}) {
  const [allOrders, setAllOrders] = useState<Order[]>(ORDERS);
  const [columnFilters, setColumnFilters] = useState<Record<string, string>>({});
  const [filterPopup, setFilterPopup] = useState<{ key: string; label: string; x: number; y: number } | null>(null);

  const orders = useMemo(() => {
    return allOrders.filter(o => {
      if (filters?.workCenter && o.workCenter !== filters.workCenter) return false;
      if (filters?.process && o.process !== filters.process) return false;
      if (filters?.batchNo && !o.batchNo.toLowerCase().includes(filters.batchNo.toLowerCase())) return false;
      if (filters?.productModel && !o.productModel.toLowerCase().includes(filters.productModel.toLowerCase())) return false;
      if (filters?.readyDateFrom && o.readyDate < filters.readyDateFrom) return false;
      if (filters?.readyDateTo && o.readyDate > filters.readyDateTo) return false;
      if (filters?.keyword) {
        const kw = filters.keyword.toLowerCase();
        const searchable = `${o.batchNo} ${o.taskNo} ${o.productFullName} ${o.productModel} ${o.productCode} ${o.customer}`.toLowerCase();
        if (!searchable.includes(kw)) return false;
      }
      for (const [key, value] of Object.entries(columnFilters)) {
        const kw = value.trim().toLowerCase();
        if (!kw) continue;
        const raw = String((o as any)[key] ?? "").toLowerCase();
        if (!raw.includes(kw)) return false;
      }
      return true;
    });
  }, [allOrders, filters, columnFilters]);

  const setOrders = (newOrders: Order[]) => setAllOrders(newOrders);
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(() => new Set());
  const [schedule, setSchedule] = useState(initSchedule);
  const [history, setHistory] = useState<Schedule[]>([initSchedule()]);
  const [histPtr, setHistPtr] = useState(0);

  const pushSchedule = (next: Schedule) => {
    setSchedule(next);
    setHistory(h => { const t = h.slice(0, histPtr + 1); const u = [...t, next].slice(-50); setHistPtr(u.length - 1); return u; });
  };
  const undo = () => { if (histPtr > 0) { setHistPtr(histPtr - 1); setSchedule(history[histPtr - 1]); } };
  const redo = () => { if (histPtr < history.length - 1) { setHistPtr(histPtr + 1); setSchedule(history[histPtr + 1]); } };

  const [selStart, setSelStart] = useState<CellCoord | null>(null);
  const [selEnd, setSelEnd] = useState<CellCoord | null>(null);
  const [isSelecting, setIsSelecting] = useState(false);
  const [editingCell, setEditingCell] = useState<CellCoord | null>(null);
  const [editValue, setEditValue] = useState("");
  const [colWidth, setColWidth] = useState(32);

  // Cell drag state
  const [cellDragSource, setCellDragSource] = useState<CellCoord | null>(null);
  const [cellDragTarget, setCellDragTarget] = useState<CellCoord | null>(null);
  const isCellDragging = useRef(false);
  const [rowDragSourceIds, setRowDragSourceIds] = useState<string[]>([]);
  const [rowDragTargetId, setRowDragTargetId] = useState<string | null>(null);
  const [rowDragInvalidReason, setRowDragInvalidReason] = useState<string | null>(null);
  const isRowDragging = useRef(false);
  const rowDragStarted = useRef(false);
  const rowDragTargetIdRef = useRef<string | null>(null);
  const [lockedRowIds, setLockedRowIds] = useState<Set<string>>(() => new Set());
  const [manualCellKeys, setManualCellKeys] = useState<Set<string>>(() => new Set());
  const [linkedCellKeys, setLinkedCellKeys] = useState<Set<string>>(() => new Set());
  const [operationLog, setOperationLog] = useState<string[]>(["已加载初始排程"]);
  const [toast, setToast] = useState<Toast>(null);
  const [shortcutHelpOpen, setShortcutHelpOpen] = useState(false);

  const selRect = useMemo(() => selStart && selEnd ? getSelectionRect(selStart, selEnd) : null, [selStart, selEnd]);

  const showToast = (message: string, type: ToastType = "info") => {
    setToast({ type, message });
    window.setTimeout(() => setToast(null), 1800);
  };

  const addLog = (message: string) => {
    setOperationLog(prev => [`${new Date().toLocaleTimeString("zh-CN", { hour12: false })} ${message}`, ...prev].slice(0, 8));
  };

  useEffect(() => {
    onSimulationSnapshot?.({
      orders: allOrders,
      schedule,
      lockedRowIds: Array.from(lockedRowIds),
      manualCellKeys: Array.from(manualCellKeys),
      linkedCellKeys: Array.from(linkedCellKeys),
      wcCapacity: WC_CAPACITY,
      shiftCols: SHIFT_COLS,
    });
  }, [allOrders, schedule, lockedRowIds, manualCellKeys, linkedCellKeys, onSimulationSnapshot]);

  useEffect(() => {
    if (!simulationApply) return;
    pushSchedule(simulationApply.schedule);
    setLinkedCellKeys(prev => new Set([...prev, ...simulationApply.changedCells]));
    addLog(`应用AI仿真方案：${simulationApply.name}`);
    showToast(`已应用 ${simulationApply.name}`, "success");
    onSimulationApplied?.();
  }, [simulationApply]);

  const getQty = useCallback((row: number, col: number) => schedule[orders[row]?.id]?.[SHIFT_COLS[col]?.key] || 0, [schedule, orders]);
  const setQtyInSched = (sched: Schedule, row: number, col: number, val: number): Schedule => {
    const oid = orders[row]?.id;
    if (!oid) return sched;
    return { ...sched, [oid]: { ...sched[oid], [SHIFT_COLS[col].key]: val } };
  };

  const moveRow = (src: number, tgt: number) => {
    if (src === tgt || tgt < 0 || tgt >= orders.length) return;
    const n = [...orders];
    const [moved] = n.splice(src, 1);
    n.splice(tgt, 0, moved);
    setOrders(n);
    addLog(`移动行 ${moved.batchNo}`);
  };

  const getRowDragSourceIds = (orderId: string) => {
    return selectedRowIds.has(orderId) ? Array.from(selectedRowIds) : [orderId];
  };

  const validateRowDrop = (sourceIds: string[], targetId: string) => {
    const sourceOrders = sourceIds.map(id => allOrders.find(o => o.id === id)).filter(Boolean) as Order[];
    const targetOrder = allOrders.find(o => o.id === targetId);
    if (sourceOrders.length === 0 || !targetOrder) return { valid: false, reason: "拖拽数据无效" };
    if (sourceIds.includes(targetId)) return { valid: false, reason: "不能拖到自身位置" };
    const diffProcess = sourceOrders.find(o => o.process !== targetOrder.process);
    if (diffProcess) {
      return { valid: false, reason: `${diffProcess.process} 不能拖到 ${targetOrder.process} 工序` };
    }
    const willChangeCenter = sourceOrders.some(o => o.workCenter !== targetOrder.workCenter);
    return {
      valid: true,
      reason: "",
      willChangeCenter,
      targetWorkCenter: targetOrder.workCenter,
      targetOrder,
      sourceOrders,
    };
  };

  const applyFixedRowDrop = (sourceIds: string[], targetId: string) => {
    const validation = validateRowDrop(sourceIds, targetId);
    if (!validation.valid || !validation.targetOrder) {
      showToast(validation.reason || "不能拖拽到该位置", "warning");
      addLog(validation.reason || "拖拽被拒绝");
      return;
    }

    const sourceSet = new Set(sourceIds);
    const moved = allOrders
      .filter(o => sourceSet.has(o.id))
      .map(o => validation.targetWorkCenter && o.workCenter !== validation.targetWorkCenter
        ? { ...o, workCenter: validation.targetWorkCenter, manual: true }
        : o,
      );
    const rest = allOrders.filter(o => !sourceSet.has(o.id));
    const targetIndex = rest.findIndex(o => o.id === targetId);
    if (targetIndex < 0) return;
    const next = [...rest];
    next.splice(targetIndex, 0, ...moved);
    setAllOrders(next);

    const action = validation.willChangeCenter
      ? `移动 ${moved.length} 行到 ${validation.targetWorkCenter}`
      : `调整 ${moved.length} 行顺序`;
    addLog(action);
    showToast(action, "success");
  };

  const toggleRowSelected = (id: string) => {
    setSelectedRowIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllVisibleSelected = () => {
    const visibleIds = orders.map(o => o.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every(id => selectedRowIds.has(id));
    setSelectedRowIds(prev => {
      const next = new Set(prev);
      if (allSelected) visibleIds.forEach(id => next.delete(id));
      else visibleIds.forEach(id => next.add(id));
      return next;
    });
  };

  const updateOrderWorkCenter = (id: string, workCenter: string) => {
    const order = allOrders.find(o => o.id === id);
    setAllOrders(prev => prev.map(o => (o.id === id ? { ...o, workCenter, manual: true } : o)));
    addLog(`修改工作中心 ${order?.batchNo ?? id} -> ${workCenter}`);
  };

  const workCenterOptions = useMemo(() => {
    const extras = allOrders.map(o => o.workCenter).filter(wc => wc && !WORK_CENTER_OPTIONS.includes(wc));
    return [...WORK_CENTER_OPTIONS, ...Array.from(new Set(extras))];
  }, [allOrders]);

  const allVisibleSelected = orders.length > 0 && orders.every(o => selectedRowIds.has(o.id));
  const someVisibleSelected = orders.some(o => selectedRowIds.has(o.id));
  const selectedRows = useMemo(() => allOrders.filter(o => selectedRowIds.has(o.id)), [allOrders, selectedRowIds]);
  const activeColumnFilterCount = Object.values(columnFilters).filter(v => v.trim()).length;

  const setColumnFilter = (key: string, value: string) => {
    setColumnFilters(prev => {
      const next = { ...prev };
      if (value.trim()) next[key] = value;
      else delete next[key];
      return next;
    });
  };

  const getColumnFilterOptions = (key: string) => {
    const values = allOrders.map(o => String((o as any)[key] ?? "")).filter(Boolean);
    return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b, "zh-CN")).slice(0, 40);
  };

  const wcShiftLoad = useMemo(() => {
    const load: Record<string, number> = {};
    allOrders.forEach(order => {
      Object.entries(schedule[order.id] || {}).forEach(([shiftKey, qty]) => {
        const key = `${order.workCenter}::${shiftKey}`;
        load[key] = (load[key] || 0) + qty;
      });
    });
    return load;
  }, [allOrders, schedule]);

  const bulkSetWorkCenter = (workCenter: string) => {
    if (!workCenter || selectedRowIds.size === 0) return;
    setAllOrders(prev => prev.map(o => selectedRowIds.has(o.id) ? { ...o, workCenter, manual: true } : o));
    addLog(`批量修改 ${selectedRowIds.size} 行工作中心 -> ${workCenter}`);
    showToast(`已批量修改 ${selectedRowIds.size} 行工作中心`, "success");
  };

  const bulkClearSchedule = () => {
    if (selectedRowIds.size === 0) return;
    const next = cloneSchedule(schedule);
    selectedRowIds.forEach(id => { next[id] = {}; });
    pushSchedule(next);
    addLog(`清空 ${selectedRowIds.size} 行排程`);
    showToast("已清空选中工单排程", "success");
  };

  const bulkToggleLock = () => {
    if (selectedRowIds.size === 0) return;
    const shouldLock = selectedRows.some(o => !lockedRowIds.has(o.id));
    setLockedRowIds(prev => {
      const next = new Set(prev);
      selectedRowIds.forEach(id => shouldLock ? next.add(id) : next.delete(id));
      return next;
    });
    addLog(`${shouldLock ? "锁定" : "解锁"} ${selectedRowIds.size} 行`);
    showToast(`${shouldLock ? "已锁定" : "已解锁"} ${selectedRowIds.size} 行`, "success");
  };

  const toggleRowsLock = (ids: string[]) => {
    if (ids.length === 0) return;
    const shouldLock = ids.some(id => !lockedRowIds.has(id));
    setLockedRowIds(prev => {
      const next = new Set(prev);
      ids.forEach(id => shouldLock ? next.add(id) : next.delete(id));
      return next;
    });
    addLog(`${shouldLock ? "锁定" : "解锁"} ${ids.length} 行`);
    showToast(`${shouldLock ? "已锁定" : "已解锁"} ${ids.length} 行`, "success");
  };

  const bulkDeleteRows = () => {
    if (selectedRowIds.size === 0) return;
    setAllOrders(prev => prev.filter(o => !selectedRowIds.has(o.id)));
    const next = cloneSchedule(schedule);
    selectedRowIds.forEach(id => { delete next[id]; });
    pushSchedule(next);
    addLog(`删除 ${selectedRowIds.size} 行`);
    setSelectedRowIds(new Set());
    showToast("已删除选中行", "success");
  };

  const bulkAutoSchedule = () => {
    if (selectedRowIds.size === 0) return;
    let next = cloneSchedule(schedule);
    selectedRows.forEach(order => {
      if (lockedRowIds.has(order.id)) return;
      next[order.id] = {};
      let remaining = order.remainingQty;
      const startIdx = SHIFT_COLS.findIndex(col => col.date >= order.readyDate);
      const perShift = Math.max(1, Math.round(order.uph * 10));
      for (let i = Math.max(0, startIdx); i < SHIFT_COLS.length && remaining > 0; i++) {
        const qty = Math.min(remaining, perShift);
        next[order.id][SHIFT_COLS[i].key] = qty;
        remaining -= qty;
      }
    });
    pushSchedule(next);
    addLog(`AI 重排 ${selectedRowIds.size} 行`);
    showToast("已按齐套日期和 UPH 自动重排", "success");
  };

  const relinkBatchSchedule = (anchorOrderId: string, anchorStartCol: number) => {
    const anchor = allOrders.find(o => o.id === anchorOrderId);
    if (!anchor) return null;
    const chain = allOrders
      .filter(o => o.taskNo === anchor.taskNo)
      .sort((a, b) => {
        const byProcess = getProcessRank(a.process) - getProcessRank(b.process);
        return byProcess !== 0 ? byProcess : a.batchNo.localeCompare(b.batchNo, "zh-CN");
      });
    const anchorIdx = chain.findIndex(o => o.id === anchorOrderId);
    if (anchorIdx < 0) return null;

    const lockedInChain = chain.find(o => o.id !== anchorOrderId && lockedRowIds.has(o.id));
    if (lockedInChain) {
      return {
        next: schedule,
        linkedKeys: new Set<string>(),
        changedCount: 0,
        conflict: `联动停止：${lockedInChain.process} ${lockedInChain.batchNo} 已锁定`,
      };
    }

    const next = cloneSchedule(schedule);
    const linkedKeys = new Set<string>();
    let changedCount = 0;

    const markOrder = (order: Order) => {
      Object.keys(next[order.id] || {}).forEach(key => linkedKeys.add(cellKey(order.id, key)));
      changedCount += 1;
    };

    const anchorSpan = scheduleOrderForward(next, anchor, anchorStartCol);
    markOrder(anchor);

    let prevEnd = anchorSpan.endCol;
    for (let i = anchorIdx + 1; i < chain.length; i++) {
      const order = chain[i];
      const span = scheduleOrderForward(next, order, Math.min(SHIFT_COLS.length - 1, prevEnd + 1));
      markOrder(order);
      prevEnd = span.endCol;
    }

    let nextStart = anchorSpan.startCol;
    for (let i = anchorIdx - 1; i >= 0; i--) {
      const order = chain[i];
      const span = scheduleOrderBackward(next, order, Math.max(0, nextStart - 1));
      markOrder(order);
      nextStart = span.startCol;
    }

    const first = chain[0];
    const firstSpan = getOrderShiftSpan(next, first.id);
    if (firstSpan && SHIFT_COLS[firstSpan.startCol]?.date < first.readyDate) {
      return {
        next,
        linkedKeys,
        changedCount,
        conflict: `联动完成但首工序早于齐套日期 ${first.readyDate}`,
      };
    }

    return { next, linkedKeys, changedCount, conflict: null };
  };

  const applyLinkedSchedule = (anchorOrder: Order, anchorStartCol: number) => {
    if (lockedRowIds.has(anchorOrder.id)) {
      showToast("该任务已锁定，不能作为联动锚点", "warning");
      return false;
    }
    const result = relinkBatchSchedule(anchorOrder.id, anchorStartCol);
    if (!result) return false;
    if (result.conflict && result.changedCount === 0) {
      showToast(result.conflict, "warning");
      addLog(result.conflict);
      return false;
    }
    pushSchedule(result.next);
    setManualCellKeys(prev => {
      const next = new Set(prev);
      next.add(cellKey(anchorOrder.id, SHIFT_COLS[anchorStartCol].key));
      return next;
    });
    setLinkedCellKeys(prev => new Set([...prev, ...result.linkedKeys]));
    addLog(`联动重排 ${anchorOrder.taskNo}，锚点 ${anchorOrder.process} ${formatShortDate(SHIFT_COLS[anchorStartCol].date)}${SHIFT_COLS[anchorStartCol].shift}`);
    showToast(result.conflict || `已联动重排 ${result.changedCount} 道工序`, result.conflict ? "warning" : "success");
    return true;
  };

  const commitEdit = () => {
    if (!editingCell) return;
    let val: number;
    if (editValue.startsWith("=")) {
      let f = editValue.slice(1).replace(/R(\d+)C(\d+)/gi, (_, r, c) => String(getQty(+r - 1, +c - 1)));
      try { val = Math.max(0, Math.round(Number(Function(`"use strict";return(${f})`)()) || 0)); } catch { val = 0; }
    } else { val = Math.max(0, parseInt(editValue) || 0); }
    const order = orders[editingCell.row];
    const shift = SHIFT_COLS[editingCell.col];
    if (order && lockedRowIds.has(order.id)) {
      showToast("该工单已锁定，不能编辑排产数量", "warning");
      setEditingCell(null);
      return;
    }
    pushSchedule(setQtyInSched(schedule, editingCell.row, editingCell.col, val));
    if (order && shift) {
      setManualCellKeys(prev => new Set(prev).add(cellKey(order.id, shift.key)));
      addLog(`编辑 ${order.batchNo} ${formatShortDate(shift.date)}${shift.shift}: ${val}`);
    }
    setEditingCell(null);
  };

  const startEdit = (row: number, col: number, replace?: string) => {
    const order = orders[row];
    if (order && lockedRowIds.has(order.id)) {
      showToast("该工单已锁定，解锁后可编辑", "warning");
      return;
    }
    setEditingCell({ row, col });
    setEditValue(replace !== undefined ? replace : (getQty(row, col) || "").toString());
  };

  const moveSelection = (dr: number, dc: number) => {
    const base = selStart || { row: 0, col: 0 };
    const r = Math.max(0, Math.min(orders.length - 1, base.row + dr));
    const c = Math.max(0, Math.min(SHIFT_COLS.length - 1, base.col + dc));
    setSelStart({ row: r, col: c }); setSelEnd({ row: r, col: c });
  };

  // Cell drag handlers
  const handleCellDragStart = (e: React.MouseEvent, row: number, col: number) => {
    const qty = getQty(row, col);
    if (qty <= 0) return;
    if (e.button !== 0) return;
    if (lockedRowIds.has(orders[row]?.id)) {
      showToast("该工单已锁定，不能拖动排程", "warning");
      return;
    }
    isCellDragging.current = true;
    setCellDragSource({ row, col });
    setCellDragTarget({ row, col });
    e.preventDefault();
    e.stopPropagation();
  };

  const handleCellDragMove = (row: number, col: number) => {
    if (!isCellDragging.current) return;
    setCellDragTarget({ row, col });
  };

  const handleCellDragEnd = () => {
    if (!isCellDragging.current || !cellDragSource || !cellDragTarget) {
      isCellDragging.current = false;
      setCellDragSource(null);
      setCellDragTarget(null);
      return;
    }
    isCellDragging.current = false;
    const src = cellDragSource;
    const tgt = cellDragTarget;
    setCellDragSource(null);
    setCellDragTarget(null);

    if (src.row === tgt.row && src.col === tgt.col) return;

    if (src.col === tgt.col && src.row !== tgt.row) {
      // Vertical drag: move row
      moveRow(src.row, tgt.row);
      setSelStart({ row: tgt.row, col: src.col });
      setSelEnd({ row: tgt.row, col: src.col });
    } else if (src.row === tgt.row && src.col !== tgt.col) {
      // Horizontal drag: move value
      const order = orders[src.row];
      if (order && lockedRowIds.has(order.id)) {
        showToast("该工单已锁定，不能移动排程", "warning");
        return;
      }
      if (order) {
        const applied = applyLinkedSchedule(order, tgt.col);
        if (!applied) return;
      }
      setSelStart({ row: tgt.row, col: tgt.col });
      setSelEnd({ row: tgt.row, col: tgt.col });
    }
  };

  const handleCellMouseDown = (e: React.MouseEvent, row: number, col: number) => {
    if (e.button === 2) return;
    if (editingCell) commitEdit();
    if (e.shiftKey && selStart) { setSelEnd({ row, col }); return; }
    setSelStart({ row, col }); setSelEnd({ row, col }); setSelectedFixedCell(null);
    // Don't immediately enter selecting mode - wait for actual drag movement
    const startX = e.clientX, startY = e.clientY;
    const onMove = (ev: MouseEvent) => {
      if (Math.abs(ev.clientX - startX) > 3 || Math.abs(ev.clientY - startY) > 3) {
        setIsSelecting(true);
        document.removeEventListener("mousemove", onMove);
        document.removeEventListener("mouseup", onUp);
      }
    };
    const onUp = () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  };
  const handleCellMouseEnter = (row: number, col: number) => {
    if (isCellDragging.current) { handleCellDragMove(row, col); return; }
    if (isSelecting) setSelEnd({ row, col });
  };
  const resetRowDrag = () => {
    isRowDragging.current = false;
    rowDragStarted.current = false;
    setRowDragSourceIds([]);
    setRowDragTargetId(null);
    rowDragTargetIdRef.current = null;
    setRowDragInvalidReason(null);
    document.body.style.cursor = "";
  };

  const handleFixedRowDragStart = (e: React.MouseEvent, order: Order) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("select,input,button")) return;
    const sourceIds = getRowDragSourceIds(order.id);
    const startX = e.clientX;
    const startY = e.clientY;
    const onMove = (ev: MouseEvent) => {
      if (rowDragStarted.current) return;
      if (Math.abs(ev.clientX - startX) < 4 && Math.abs(ev.clientY - startY) < 4) return;
      rowDragStarted.current = true;
      isRowDragging.current = true;
      rowDragTargetIdRef.current = order.id;
      setRowDragSourceIds(sourceIds);
      setRowDragTargetId(order.id);
      document.body.style.cursor = "grabbing";
    };
    const onUp = () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
      if (!rowDragStarted.current) return;
      const targetId = rowDragTargetIdRef.current;
      if (targetId && targetId !== order.id) applyFixedRowDrop(sourceIds, targetId);
      resetRowDrag();
    };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  };

  const handleFixedRowDragEnter = (target: Order) => {
    if (!isRowDragging.current || rowDragSourceIds.length === 0) return;
    rowDragTargetIdRef.current = target.id;
    setRowDragTargetId(target.id);
    const validation = validateRowDrop(rowDragSourceIds, target.id);
    setRowDragInvalidReason(validation.valid ? null : validation.reason);
  };

  const handleMouseUp = () => {
    if (isCellDragging.current) { handleCellDragEnd(); return; }
    setIsSelecting(false);
  };

  useEffect(() => {
    document.addEventListener("mouseup", handleMouseUp);
    return () => document.removeEventListener("mouseup", handleMouseUp);
  });

  // ─── Copy / Paste ─────────────────────────────────────────────
  const handleCopy = () => {
    if (!selRect) return;
    const rows: string[] = [];
    for (let r = selRect.minRow; r <= selRect.maxRow; r++) {
      const cells: string[] = [];
      for (let c = selRect.minCol; c <= selRect.maxCol; c++) cells.push(String(getQty(r, c)));
      rows.push(cells.join("\t"));
    }
    navigator.clipboard.writeText(rows.join("\n")).catch(() => {});
  };

  const handlePaste = async () => {
    if (!selStart) return;
    try {
      const text = await navigator.clipboard.readText();
      if (!text) return;
      const data = text.split("\n").filter(l => l.trim()).map(line => line.split("\t").map(v => parseInt(v) || 0));
      let next = cloneSchedule(schedule);
      const changed = new Set<string>();
      for (let r = 0; r < data.length; r++) for (let c = 0; c < data[r].length; c++) {
        const tr = selStart.row + r, tc = selStart.col + c;
        const order = orders[tr];
        if (order && lockedRowIds.has(order.id)) continue;
        if (tr < orders.length && tc < SHIFT_COLS.length) {
          next = setQtyInSched(next, tr, tc, data[r][c]);
          if (order) changed.add(cellKey(order.id, SHIFT_COLS[tc].key));
        }
      }
      pushSchedule(next);
      setManualCellKeys(prev => new Set([...prev, ...changed]));
      addLog(`粘贴 ${data.length}×${Math.max(...data.map(r => r.length))} 区域`);
      showToast("已粘贴排程数据", "success");
    } catch {}
  };

  // ─── Right-click menu ─────────────────────────────────────────
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; visible: boolean }>({ x: 0, y: 0, visible: false });

  const handleContextMenu = (e: React.MouseEvent, row: number, col: number) => {
    e.preventDefault();
    if (!selRect || !isCellInSel(row, col, selRect)) { setSelStart({ row, col }); setSelEnd({ row, col }); }
    setCtxMenu({ x: e.clientX, y: e.clientY, visible: true });
  };

  const ctxClear = () => {
    if (!selRect) return;
    let next = cloneSchedule(schedule);
    for (let r = selRect.minRow; r <= selRect.maxRow; r++) {
      if (lockedRowIds.has(orders[r]?.id)) continue;
      for (let c = selRect.minCol; c <= selRect.maxCol; c++) next = setQtyInSched(next, r, c, 0);
    }
    pushSchedule(next);
    addLog("清空选区");
    setCtxMenu(m => ({ ...m, visible: false }));
  };

  const ctxDistribute = () => {
    if (!selRect) return;
    let total = 0, count = 0;
    for (let r = selRect.minRow; r <= selRect.maxRow; r++) for (let c = selRect.minCol; c <= selRect.maxCol; c++) { total += getQty(r, c); count++; }
    if (count === 0) return;
    const per = Math.round(total / count);
    let next = cloneSchedule(schedule);
    for (let r = selRect.minRow; r <= selRect.maxRow; r++) {
      if (lockedRowIds.has(orders[r]?.id)) continue;
      for (let c = selRect.minCol; c <= selRect.maxCol; c++) next = setQtyInSched(next, r, c, per);
    }
    pushSchedule(next);
    addLog(`平均分配选区为 ${per}`);
    setCtxMenu(m => ({ ...m, visible: false }));
  };

  const fillSelection = (value?: number) => {
    if (!selRect || !selStart) return;
    const v = value ?? getQty(selStart.row, selStart.col);
    let next = cloneSchedule(schedule);
    const changed = new Set<string>();
    for (let r = selRect.minRow; r <= selRect.maxRow; r++) {
      const order = orders[r];
      if (!order || lockedRowIds.has(order.id)) continue;
      for (let c = selRect.minCol; c <= selRect.maxCol; c++) {
        next = setQtyInSched(next, r, c, v);
        changed.add(cellKey(order.id, SHIFT_COLS[c].key));
      }
    }
    pushSchedule(next);
    setManualCellKeys(prev => new Set([...prev, ...changed]));
    addLog(`批量填充选区为 ${v}`);
  };

  const shiftSelection = (delta: number) => {
    if (!selRect) return;
    let next = cloneSchedule(schedule);
    for (let r = selRect.minRow; r <= selRect.maxRow; r++) {
      const order = orders[r];
      if (!order || lockedRowIds.has(order.id)) continue;
      const rowValues = new Map<number, number>();
      for (let c = selRect.minCol; c <= selRect.maxCol; c++) rowValues.set(c, getQty(r, c));
      rowValues.forEach((v, c) => { next = setQtyInSched(next, r, c, 0); });
      rowValues.forEach((v, c) => {
        const targetCol = c + delta;
        if (targetCol >= 0 && targetCol < SHIFT_COLS.length) {
          next = setQtyInSched(next, r, targetCol, v + (next[order.id]?.[SHIFT_COLS[targetCol].key] || 0));
        }
      });
    }
    pushSchedule(next);
    addLog(delta > 0 ? "选区顺延一班" : "选区提前一班");
  };

  const selectEntireDay = (date: string) => {
    const cols = SHIFT_COLS.map((c, idx) => c.date === date ? idx : -1).filter(idx => idx >= 0);
    if (cols.length === 0 || orders.length === 0) return;
    setSelStart({ row: 0, col: cols[0] });
    setSelEnd({ row: orders.length - 1, col: cols[cols.length - 1] });
    setSelectedFixedCell(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") {
        if (e.key === "Escape") {
          setShortcutHelpOpen(false);
          setFilterPopup(null);
          setCtxMenu(m => ({ ...m, visible: false }));
        }
        return;
      }
      const cmd = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      const currentOrder = selStart ? orders[selStart.row] : null;
      const currentRowIds = currentOrder
        ? (selectedRowIds.has(currentOrder.id) ? Array.from(selectedRowIds) : [currentOrder.id])
        : [];
      const runShortcut = (condition: boolean, run: () => void) => {
        if (!condition) return false;
        e.preventDefault();
        run();
        return true;
      };

      const shortcuts: { when: boolean; run: () => void }[] = [
        { when: key === "escape", run: () => { setShortcutHelpOpen(false); setFilterPopup(null); setCtxMenu(m => ({ ...m, visible: false })); setSelStart(null); setSelEnd(null); resetRowDrag(); } },
        { when: key === "?" || (e.shiftKey && e.key === "/"), run: () => setShortcutHelpOpen(v => !v) },
        { when: key === "/" && !e.shiftKey && !cmd && !e.altKey, run: () => document.getElementById("aps-global-search")?.focus() },
        { when: cmd && key === "z" && !e.shiftKey, run: undo },
        { when: cmd && (key === "y" || (key === "z" && e.shiftKey)), run: redo },
        { when: cmd && key === "c", run: handleCopy },
        { when: cmd && key === "v", run: handlePaste },
        { when: cmd && key === "x", run: () => { handleCopy(); ctxClear(); } },
        { when: cmd && key === "a", run: () => { if (orders.length > 0) { setSelStart({ row: 0, col: 0 }); setSelEnd({ row: orders.length - 1, col: SHIFT_COLS.length - 1 }); } } },
      ];

      for (const shortcut of shortcuts) {
        if (runShortcut(shortcut.when, shortcut.run)) return;
      }

      if (editingCell) return;
      if (!selStart) return;

      const selectionShortcuts: { when: boolean; run: () => void }[] = [
        { when: e.key === " " && !e.shiftKey && !cmd && !e.altKey, run: () => { if (currentOrder) toggleRowSelected(currentOrder.id); } },
        { when: e.key === " " && e.shiftKey && !cmd && !e.altKey, run: () => { if (currentOrder) setSelectedRowIds(new Set([currentOrder.id])); } },
        { when: e.key === " " && cmd && !e.shiftKey && !e.altKey, run: () => { if (orders.length) { setSelStart({ row: 0, col: selStart.col }); setSelEnd({ row: orders.length - 1, col: selStart.col }); } } },
        { when: e.altKey && !e.shiftKey && e.key === "ArrowRight", run: () => shiftSelection(1) },
        { when: e.altKey && !e.shiftKey && e.key === "ArrowLeft", run: () => shiftSelection(-1) },
        { when: e.altKey && e.shiftKey && e.key === "ArrowRight", run: () => shiftSelection(2) },
        { when: e.altKey && e.shiftKey && e.key === "ArrowLeft", run: () => shiftSelection(-2) },
        { when: e.altKey && key === "l", run: () => { if (currentOrder) applyLinkedSchedule(currentOrder, selStart.col); } },
        { when: e.altKey && key === "a", run: () => { if (selectedRowIds.size > 0) bulkAutoSchedule(); } },
        { when: e.altKey && key === "k", run: () => toggleRowsLock(currentRowIds) },
        { when: e.altKey && key === "f", run: () => setColumnFilters({}) },
      ];

      for (const shortcut of selectionShortcuts) {
        if (runShortcut(shortcut.when, shortcut.run)) return;
      }

      // Alt+Shift+ArrowUp/Down reorders the current row. Shift+Arrow keeps Excel-like range expansion.
      if (e.altKey && e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        e.preventDefault();
        const dir = e.key === "ArrowUp" ? -1 : 1;
        const newRow = selStart.row + dir;
        if (newRow >= 0 && newRow < orders.length) {
          moveRow(selStart.row, newRow);
          setSelStart({ row: newRow, col: selStart.col });
          setSelEnd({ row: newRow, col: selStart.col });
        }
        return;
      }

      if (e.shiftKey && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        const dr = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
        const dc = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
        const base = selEnd || selStart;
        setSelEnd({
          row: Math.max(0, Math.min(orders.length - 1, base.row + dr)),
          col: Math.max(0, Math.min(SHIFT_COLS.length - 1, base.col + dc)),
        });
      }
      else if (e.key === "ArrowUp") { e.preventDefault(); moveSelection(-1, 0); }
      else if (e.key === "ArrowDown") { e.preventDefault(); moveSelection(1, 0); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); moveSelection(0, -1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); moveSelection(0, 1); }
      else if (e.key === "Tab") { e.preventDefault(); moveSelection(0, e.shiftKey ? -1 : 1); }
      else if (cmd && e.key === "Enter") { e.preventDefault(); fillSelection(); }
      else if (e.key === "Enter") { e.preventDefault(); startEdit(selStart.row, selStart.col); }
      else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        if (selRect) {
          let next = cloneSchedule(schedule);
          for (let r = selRect.minRow; r <= selRect.maxRow; r++) {
            if (lockedRowIds.has(orders[r]?.id)) continue;
            for (let c = selRect.minCol; c <= selRect.maxCol; c++) next = setQtyInSched(next, r, c, 0);
          }
          pushSchedule(next);
          addLog("键盘清空选区");
        }
      }
      else if (/^[0-9=]$/.test(e.key) && !cmd) { e.preventDefault(); startEdit(selStart.row, selStart.col, e.key); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });


  const selStats = useMemo(() => {
    if (!selRect) return null;
    let sum = 0, cnt = 0;
    for (let r = selRect.minRow; r <= selRect.maxRow; r++) for (let c = selRect.minCol; c <= selRect.maxCol; c++) { const v = getQty(r, c); if (v > 0) { sum += v; cnt++; } }
    return cnt > 0 ? { sum, cnt, avg: Math.round(sum / cnt) } : null;
  }, [selRect, schedule, orders, getQty]);

  // ─── Bottom panel data ─────────────────────────────────────────
  const selectedOrder = selStart ? orders[selStart.row] : null;

  const panelMetrics = useMemo(() => {
    // Area 1: 指标
    let totalScheduled = 0;
    let totalCapacity = 0;
    const wcSeen = new Set<string>();
    orders.forEach(o => {
      Object.values(schedule[o.id] || {}).forEach(v => { totalScheduled += v; });
      if (!wcSeen.has(o.workCenter)) {
        wcSeen.add(o.workCenter);
        totalCapacity += (WC_CAPACITY[o.workCenter] || 2000) * SHIFT_COLS.length;
      }
    });
    const capacityUtil = totalCapacity > 0 ? (totalScheduled / totalCapacity * 100).toFixed(1) : "0";

    // 承诺满足率
    let metCount = 0;
    orders.forEach(o => {
      if (o.endTime.slice(0, 10) <= o.promiseShipDate) metCount++;
    });
    const promiseRate = orders.length > 0 ? (metCount / orders.length * 100).toFixed(1) : "0";

    return { capacityUtil, promiseRate };
  }, [orders, schedule]);

  const wcInfo = useMemo(() => {
    if (!selectedOrder || !selStart) return null;
    const col = SHIFT_COLS[selStart.col];
    if (!col) return null;
    const available = 20; // 10h * 2 shifts
    const sameWC = orders.filter(x => x.workCenter === selectedOrder.workCenter);
    let scheduledHours = 0;
    sameWC.forEach(x => {
      const qty = schedule[x.id]?.[col.key] || 0;
      scheduledHours += qty / x.uph;
    });
    const remaining = available - scheduledHours;
    const overCapacity = scheduledHours > available * 1.1;
    const remainingSchedulableQty = Math.max(0, Math.floor(remaining * selectedOrder.uph));
    return {
      name: selectedOrder.workCenter,
      available,
      scheduled: scheduledHours.toFixed(1),
      remaining: remaining.toFixed(1),
      remainingSchedulableQty,
      overCapacity,
    };
  }, [selectedOrder, selStart, orders, schedule]);

  const batchInfo = useMemo(() => {
    if (!selectedOrder) return null;
    let totalScheduled = 0;
    Object.values(schedule[selectedOrder.id] || {}).forEach(v => { totalScheduled += v; });
    const unscheduled = selectedOrder.orderQty - totalScheduled;
    const canMeet = selectedOrder.endTime.slice(0, 10) <= selectedOrder.promiseShipDate;
    return { batchNo: selectedOrder.batchNo, orderQty: selectedOrder.orderQty, scheduled: totalScheduled, unscheduled: Math.max(0, unscheduled), process: selectedOrder.process, canMeet };
  }, [selectedOrder, schedule]);

  const relatedOrders = useMemo(() => {
    if (!selectedOrder) return [];
    return ORDERS.filter(o => o.taskNo === selectedOrder.taskNo).sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [selectedOrder]);

  const ganttData = useMemo(() => {
    if (!selectedOrder || relatedOrders.length === 0) return null;
    const readyDate = selectedOrder.readyDate;
    const shipDate = selectedOrder.promiseShipDate;
    let minTime = readyDate;
    let maxTime = shipDate;
    relatedOrders.forEach(o => {
      if (o.startTime < minTime) minTime = o.startTime.slice(0, 10);
      if (o.endTime.slice(0, 10) > maxTime) maxTime = o.endTime.slice(0, 10);
    });
    const startD = new Date(minTime); startD.setDate(startD.getDate() - 1);
    const endD = new Date(maxTime); endD.setDate(endD.getDate() + 1);
    const totalMs = endD.getTime() - startD.getTime();
    const getPos = (dateStr: string) => {
      const d = new Date(dateStr);
      return Math.max(0, Math.min(100, ((d.getTime() - startD.getTime()) / totalMs) * 100));
    };
    const lastEnd = relatedOrders.reduce((l, o) => o.endTime > l ? o.endTime : l, "");
    const shipOverdue = shipDate < lastEnd.slice(0, 10);
    return { getPos, readyDate, shipDate, shipOverdue };
  }, [selectedOrder, relatedOrders]);

  const handleColResize = (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    const sx = e.clientX, sw = colWidth;
    const onM = (ev: MouseEvent) => setColWidth(Math.max(24, sw + ev.clientX - sx));
    const onU = () => { document.removeEventListener("mousemove", onM); document.removeEventListener("mouseup", onU); };
    document.addEventListener("mousemove", onM); document.addEventListener("mouseup", onU);
  };

  const selectedRowsCompatibleWorkCenters = useMemo(() => {
    if (selectedRows.length === 0) return workCenterOptions;
    const sets = selectedRows.map(o => new Set(getCompatibleWorkCenters(o.process, o.workCenter)));
    return workCenterOptions.filter(wc => sets.every(s => s.has(wc)));
  }, [selectedRows, workCenterOptions]);

  const shortcutGroups: ShortcutGroup[] = [
    {
      group: "导航与选择",
      items: [
        { keys: "↑ ↓ ← →", label: "移动当前单元格" },
        { keys: "Shift + ↑ ↓ ← →", label: "扩展选区" },
        { keys: "Tab / Shift+Tab", label: "横向移动" },
        { keys: "Space", label: "切换当前行选中状态" },
        { keys: "Shift + Space", label: "只选中当前行" },
        { keys: "Ctrl/Cmd + Space", label: "选中当前班次列" },
        { keys: "Esc", label: "关闭弹窗并清空当前选择" },
      ],
    },
    {
      group: "编辑",
      items: [
        { keys: "Enter", label: "编辑当前单元格" },
        { keys: "数字 / =", label: "直接输入数量或公式" },
        { keys: "Delete / Backspace", label: "清空选区" },
        { keys: "Ctrl/Cmd + C/V/X", label: "复制 / 粘贴 / 剪切选区" },
        { keys: "Ctrl/Cmd + Enter", label: "用首格填充选区" },
        { keys: "Ctrl/Cmd + Z/Y", label: "撤销 / 重做" },
      ],
    },
    {
      group: "排程",
      items: [
        { keys: "Alt/Option + ←/→", label: "提前 / 顺延一班" },
        { keys: "Alt/Option + Shift + ←/→", label: "提前 / 顺延一天" },
        { keys: "Alt/Option + L", label: "联动重排当前批次" },
        { keys: "Alt/Option + A", label: "AI 重排选中任务" },
        { keys: "Alt/Option + K", label: "锁定 / 解锁当前或选中任务" },
        { keys: "Alt/Option + Shift + ↑/↓", label: "当前行上移 / 下移" },
      ],
    },
    {
      group: "筛选与帮助",
      items: [
        { keys: "/", label: "聚焦顶部搜索框" },
        { keys: "Alt/Option + F", label: "清除所有列筛选" },
        { keys: "? / Shift + /", label: "打开或关闭快捷键帮助" },
      ],
    },
  ];

  // ─── Fixed columns definition ─────────────────────────────────
  const fixedCols = [
    { key: "workCenter", label: "工作中心", w: 96 },
    { key: "process", label: "工序", w: 44 },
    { key: "batchNo", label: "任务单号", w: 96 },
    { key: "taskNo", label: "生产批次号", w: 86 },
    { key: "customer", label: "客户", w: 56 },
    { key: "productCode", label: "产品代码", w: 96 },
    { key: "productModel", label: "产品型号", w: 80 },
    { key: "readyDate", label: "齐套日期", w: 76 },
    { key: "promiseShipDate", label: "承诺开始发运", w: 86 },
    { key: "orderQty", label: "工单数量", w: 60 },
    { key: "completedQty", label: "已完成数", w: 60 },
    { key: "remainingQty", label: "未完成数", w: 60 },
    { key: "progress", label: "进度", w: 44 },
    { key: "uph", label: "UPH", w: 40 },
    { key: "startTime", label: "开始时间", w: 110 },
    { key: "endTime", label: "结束时间", w: 110 },
  ];

  const [fixedColWidths, setFixedColWidths] = useState<Record<string, number>>(() => {
    const m: Record<string, number> = {};
    fixedCols.forEach(c => { m[c.key] = c.w; });
    return m;
  });
  const [selectedFixedCell, setSelectedFixedCell] = useState<{ row: number; colKey: string } | null>(null);
  const [copiedToast, setCopiedToast] = useState(false);
  const [ganttPopup, setGanttPopup] = useState<{ x: number; y: number; order: Order } | null>(null);

  const handleFixedColResize = (key: string, e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    const sx = e.clientX, sw = fixedColWidths[key];
    const onM = (ev: MouseEvent) => setFixedColWidths(prev => ({ ...prev, [key]: Math.max(30, sw + ev.clientX - sx) }));
    const onU = () => { document.removeEventListener("mousemove", onM); document.removeEventListener("mouseup", onU); };
    document.addEventListener("mousemove", onM); document.addEventListener("mouseup", onU);
  };

  const handleFixedCellDblClick = (o: Order, key: string) => {
    const val = String((o as any)[key] ?? "");
    navigator.clipboard.writeText(val).catch(() => {});
    setCopiedToast(true);
    setTimeout(() => setCopiedToast(false), 1200);
  };

  return (
    <div className="flex-1 flex flex-col select-none overflow-hidden bg-slate-50 text-slate-700" onClick={() => { setCtxMenu(m => ({ ...m, visible: false })); setFilterPopup(null); }} tabIndex={0}>
      {selectedRowIds.size > 0 && (
        <div className="shrink-0 h-10 px-4 bg-white/95 border-b border-slate-200 shadow-sm flex items-center gap-2 text-[11px] text-slate-700">
          <span className="rounded-full bg-blue-50 px-2.5 py-1 font-semibold text-blue-700">已选 {selectedRowIds.size} 条</span>
          <select
            className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white outline-none focus:border-blue-300"
            value=""
            onChange={e => bulkSetWorkCenter(e.target.value)}
          >
            <option value="">批量修改工作中心</option>
            {selectedRowsCompatibleWorkCenters.map(wc => (
              <option key={wc} value={wc}>{wc}（产能 {WC_CAPACITY[wc] || 2000}/班）</option>
            ))}
          </select>
          <button className="h-7 px-2.5 rounded-lg bg-slate-900 text-white hover:bg-slate-700" onClick={bulkAutoSchedule}>AI重排</button>
          <button className="h-7 px-2.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50" onClick={bulkToggleLock}>
            {selectedRows.some(o => !lockedRowIds.has(o.id)) ? "锁定" : "解锁"}
          </button>
          <button className="h-7 px-2.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50" onClick={bulkClearSchedule}>清空排程</button>
          <button className="h-7 px-2.5 rounded-lg bg-white border border-red-100 text-red-600 hover:bg-red-50" onClick={bulkDeleteRows}>删除</button>
          <button className="ml-auto h-7 px-2.5 rounded-lg text-slate-500 hover:bg-slate-100" onClick={() => setSelectedRowIds(new Set())}>取消选择</button>
        </div>
      )}
      {rowDragSourceIds.length > 0 && (
        <div className={`shrink-0 h-8 px-4 border-b flex items-center justify-between text-[11px] ${rowDragInvalidReason ? "bg-red-50 border-red-100 text-red-700" : "bg-emerald-50 border-emerald-100 text-emerald-700"}`}>
          <span>
            正在拖动 {rowDragSourceIds.length} 个任务
            {rowDragTargetId && !rowDragInvalidReason && " · 松手后插入目标位置"}
          </span>
          <span>{rowDragInvalidReason || "同线体调顺序 / 同工序跨线体调工作中心"}</span>
        </div>
      )}

      {/* Grid */}
      <div className="flex-1 overflow-auto relative min-h-0 p-2">
        <div className="inline-flex min-w-full rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          {/* Fixed left columns */}
          <div className="sticky left-0 z-20 bg-white shadow-[4px_0_16px_rgba(15,23,42,0.06)]">
            {/* Header */}
            <div className="flex h-11 border-b border-slate-200 bg-slate-100/80">
              <div style={{ width: 34 }} className="shrink-0 flex items-center justify-center border-r border-slate-200/80">
                <input
                  type="checkbox"
                  className="w-3.5 h-3.5 cursor-pointer accent-slate-800"
                  checked={allVisibleSelected}
                  ref={el => { if (el) el.indeterminate = someVisibleSelected && !allVisibleSelected; }}
                  onChange={toggleAllVisibleSelected}
                  title="全选当前页"
                />
              </div>
              {fixedCols.map(c => (
                <div key={c.key} style={{ width: fixedColWidths[c.key] }} className="relative px-2 flex items-center text-[10px] font-semibold tracking-wide text-slate-500 border-r border-slate-200/80 whitespace-nowrap group">
                  <span className="truncate pr-5">{c.label}</span>
                  <button
                    className={`absolute right-1 top-1/2 -translate-y-1/2 w-[18px] h-[18px] rounded-md flex items-center justify-center text-[12px] leading-none transition ${columnFilters[c.key]?.trim() ? "bg-slate-800 text-white shadow-sm" : "text-slate-300 hover:bg-white hover:text-slate-600 opacity-0 group-hover:opacity-100"}`}
                    title={`${c.label}筛选`}
                    onClick={e => {
                      e.stopPropagation();
                      setFilterPopup({ key: c.key, label: c.label, x: e.clientX, y: e.clientY });
                    }}
                  >
                    ▾
                  </button>
                  <div className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-blue-400/40" onMouseDown={e => handleFixedColResize(c.key, e)} />
                </div>
              ))}
            </div>
            {/* Rows */}
            {orders.map((o, rowIdx) => {
              const isRowSel = selStart?.row === rowIdx;
              const isChecked = selectedRowIds.has(o.id);
              const isLocked = lockedRowIds.has(o.id);
              const isDragTarget = cellDragTarget?.row === rowIdx && cellDragSource && cellDragSource.col === cellDragTarget?.col;
              const isRowDragSource = rowDragSourceIds.includes(o.id);
              const isRowDragTarget = rowDragTargetId === o.id;
              return (
                <div
                  key={o.id}
                  className={`flex h-8 border-b border-slate-100 hover:bg-slate-50/80 transition-colors ${isLocked ? "bg-slate-100/80 text-slate-500" : isChecked ? "bg-blue-50/80" : isRowSel ? "bg-blue-50/50" : rowIdx % 2 === 1 ? "bg-slate-50/35" : "bg-white"} ${isDragTarget ? "!bg-blue-100/60" : ""} ${isRowDragSource ? "opacity-50" : ""} ${isRowDragTarget ? (rowDragInvalidReason ? "!bg-red-50 outline outline-1 -outline-offset-1 outline-red-300" : "!bg-emerald-50 outline outline-1 -outline-offset-1 outline-emerald-400") : ""}`}
                  onMouseEnter={() => handleFixedRowDragEnter(o)}
                  title={isRowDragTarget && rowDragInvalidReason ? rowDragInvalidReason : undefined}
                >
                  <div style={{ width: 34 }} className="shrink-0 flex items-center justify-center border-r border-slate-100">
                    <input
                      type="checkbox"
                      className="w-3.5 h-3.5 cursor-pointer accent-slate-800"
                      checked={isChecked}
                      onChange={() => toggleRowSelected(o.id)}
                      onClick={e => e.stopPropagation()}
                    />
                  </div>
                  {fixedCols.map(c => {
                    const val = (o as any)[c.key];
                    const isFixedSel = selectedFixedCell?.row === rowIdx && selectedFixedCell?.colKey === c.key;
                    let content: React.ReactNode = <span className="truncate text-[11px] leading-none">{val}</span>;
                    if (c.key === "workCenter") {
                      const compatibleOptions = getCompatibleWorkCenters(o.process, o.workCenter);
                      content = (
                        <select
                          value={o.workCenter}
                          onChange={e => updateOrderWorkCenter(o.id, e.target.value)}
                          onClick={e => e.stopPropagation()}
                          onMouseDown={e => e.stopPropagation()}
                          disabled={isLocked}
                          className="w-full h-6 text-[10px] border border-slate-200 rounded-md bg-white text-slate-700 outline-none focus:border-blue-400 cursor-pointer truncate disabled:bg-slate-100 disabled:text-slate-400"
                        >
                          {compatibleOptions.map(wc => (
                            <option key={wc} value={wc}>{wc}（{WC_CAPACITY[wc] || 2000}/班）</option>
                          ))}
                        </select>
                      );
                    } else if (c.key === "progress") content = <span className={`rounded-full px-1.5 py-0.5 font-num text-[10px] ${o.progress >= 100 ? "bg-emerald-50 text-emerald-700" : o.progress > 0 ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-400"}`}>{o.progress}%</span>;
                    else if (["orderQty", "completedQty", "remainingQty", "uph"].includes(c.key)) content = <span className="font-num text-[11px] text-slate-700">{val?.toLocaleString?.() || val}</span>;
                    else if (c.key === "startTime" || c.key === "endTime") content = <span className="font-num text-[10px] text-slate-500">{val}</span>;
                    else if (c.key === "readyDate" || c.key === "promiseShipDate") content = <span className="font-num text-[10px]">{val}</span>;
                    return (
                      <div
                        key={c.key}
                        style={{ width: fixedColWidths[c.key] }}
                        className={`px-2 flex items-center border-r border-slate-100 overflow-hidden cursor-grab active:cursor-grabbing ${isFixedSel ? "!bg-blue-50 outline outline-1 -outline-offset-1 outline-blue-400" : ""}`}
                        onMouseDown={e => handleFixedRowDragStart(e, o)}
                        onClick={() => { setSelectedFixedCell({ row: rowIdx, colKey: c.key }); setSelStart(null); setSelEnd(null); }}
                        onDoubleClick={() => handleFixedCellDblClick(o, c.key)}
                      >
                        {c.key === "batchNo" && isLocked && <span className="mr-1 text-[10px] text-slate-400" title="已锁定">🔒</span>}
                        {c.key === "batchNo" && o.manual && !isLocked && <span className="mr-1 text-[11px] text-amber-500" title="人工调整">✎</span>}
                        {content}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* Shift columns */}
          <div className="flex-1">
            {/* Two-level header: date row + shift row */}
            <div className="h-11 border-b border-slate-200 bg-slate-100/80 flex flex-col">
              {/* Date row */}
              <div className="flex h-[22px]">
                {DATES.map((d, i) => {
                  const wd = getWeekday(d);
                  const isWE = wd === "六" || wd === "日";
                  const isDateSelected = selRect && SHIFT_COLS[selRect.minCol]?.date === d && SHIFT_COLS[selRect.maxCol]?.date === d && selRect.minRow === 0 && selRect.maxRow === orders.length - 1;
                  return (
                    <div
                      key={d}
                      style={{ width: colWidth * 2 }}
                      className={`shrink-0 flex items-center justify-center border-r border-slate-200/70 text-[9px] font-semibold relative cursor-pointer ${isDateSelected ? "!bg-blue-100 text-blue-700" : isWE ? "bg-amber-50/60 text-amber-700" : "text-slate-600"}`}
                      onClick={() => selectEntireDay(d)}
                      title="点击选择当天所有班次"
                    >
                      {formatShortDate(d)}
                      {i === 0 && <div className="absolute right-0 top-0 bottom-0 w-0.5 cursor-col-resize hover:bg-blue-400/50" onMouseDown={handleColResize} />}
                    </div>
                  );
                })}
              </div>
              {/* Shift row */}
              <div className="flex h-[22px]">
                {SHIFT_COLS.map((c, i) => (
                  <div
                    key={c.key}
                    style={{ width: colWidth }}
                    className={`shrink-0 flex items-center justify-center border-r border-slate-200/70 text-[9px] cursor-pointer ${selStart?.col === i ? "bg-blue-50/80 font-semibold text-blue-700" : "text-slate-500"}`}
                    onClick={() => { if (orders.length) { setSelStart({ row: 0, col: i }); setSelEnd({ row: orders.length - 1, col: i }); } }}
                    title="点击选择整列班次"
                  >
                    {c.shift}
                  </div>
                ))}
              </div>
            </div>

            {/* Data rows */}
            {orders.map((o, rowIdx) => (
              <div key={o.id} className={`flex h-8 border-b border-slate-100 ${rowIdx % 2 === 1 ? "bg-slate-50/25" : "bg-white"}`}>
                {SHIFT_COLS.map((col, colIdx) => {
                  const qty = getQty(rowIdx, colIdx);
                  const isSel = isCellInSel(rowIdx, colIdx, selRect);
                  const isSingle = selStart?.row === rowIdx && selStart?.col === colIdx && selRect?.minRow === selRect?.maxRow && selRect?.minCol === selRect?.maxCol;
                  const isEditing = editingCell?.row === rowIdx && editingCell?.col === colIdx;
                  const isWE = getWeekday(col.date) === "六" || getWeekday(col.date) === "日";
                  const isRowHL = selStart?.row === rowIdx && !isSel;
                  const isColHL = selStart?.col === colIdx && !isSel;
                  const isDragTgt = cellDragTarget?.row === rowIdx && cellDragTarget?.col === colIdx && cellDragSource && !(cellDragSource.row === rowIdx && cellDragSource.col === colIdx);
                  const isLocked = lockedRowIds.has(o.id);
                  const loadKey = `${o.workCenter}::${col.key}`;
                  const capacity = WC_CAPACITY[o.workCenter] || 2000;
                  const isOverCapacity = (wcShiftLoad[loadKey] || 0) > capacity;
                  const isManual = manualCellKeys.has(cellKey(o.id, col.key));
                  const isLinked = linkedCellKeys.has(cellKey(o.id, col.key));

                  return (
                    <div
                      key={colIdx}
                      style={{ width: colWidth }}
                      className={`shrink-0 border-r border-slate-100 flex items-center justify-center relative text-[10px] transition-colors
                        ${isLocked ? "bg-slate-100/70" : isOverCapacity ? "bg-rose-50/80" : isLinked ? "bg-violet-50/70" : isWE ? "bg-amber-50/20" : ""}
                        ${(isRowHL || isColHL) ? "!bg-blue-50/30" : ""}
                        ${isSel && !isEditing ? "!bg-blue-100/50 outline outline-1 -outline-offset-1 outline-blue-300" : ""}
                        ${isSingle && !isEditing ? "!outline-2 !outline-blue-500" : ""}
                        ${isDragTgt ? "!bg-emerald-100/60 !outline !outline-1 !outline-emerald-400" : ""}
                      `}
                      title={isOverCapacity ? `${o.workCenter} ${formatShortDate(col.date)}${col.shift} 超产能：${wcShiftLoad[loadKey]}/${capacity}` : undefined}
                      onMouseDown={e => {
                        if (qty > 0 && !e.shiftKey && e.button === 0) {
                          handleCellDragStart(e, rowIdx, colIdx);
                        }
                        handleCellMouseDown(e, rowIdx, colIdx);
                      }}
                      onMouseEnter={() => handleCellMouseEnter(rowIdx, colIdx)}
                      onDoubleClick={() => startEdit(rowIdx, colIdx)}
                      onContextMenu={e => handleContextMenu(e, rowIdx, colIdx)}
                    >
                      {isEditing ? (
                        <input
                          autoFocus type="text"
                          className="w-[calc(100%-4px)] h-6 text-center text-[10px] border border-blue-400 rounded-md outline-none bg-white z-10 font-num shadow-sm"
                          value={editValue}
                          onChange={e => setEditValue(e.target.value)}
                          onBlur={commitEdit}
                          onMouseDown={e => e.stopPropagation()}
                          onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); commitEdit(); moveSelection(1, 0); } else if (e.key === "Tab") { e.preventDefault(); commitEdit(); moveSelection(0, e.shiftKey ? -1 : 1); } else if (e.key === "Escape") setEditingCell(null); else e.stopPropagation(); }}
                        />
                      ) : qty > 0 ? (
                        <span className="font-num font-semibold text-slate-700">{qty}</span>
                      ) : null}
                      {isManual && !isEditing && <span className="absolute right-1 top-1 w-1.5 h-1.5 rounded-full bg-amber-400 ring-1 ring-white" title="人工调整" />}
                      {isLinked && !isManual && !isEditing && <span className="absolute right-1 top-1 w-1.5 h-1.5 rounded-full bg-violet-400 ring-1 ring-white" title="联动调整" />}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom detail panel */}
      {selStart && selectedOrder && (
        <div className="shrink-0 m-2 mt-0 h-[136px] rounded-xl border border-slate-200 bg-white shadow-sm flex overflow-hidden">
          {/* Area 1: 指标 */}
          <div className="w-[200px] border-r border-slate-100 p-2.5 bg-slate-50/50">
            <div className="text-[10px] font-semibold text-slate-700 mb-1.5">排程指标</div>
            <div className="grid grid-cols-3 gap-1.5">
              <div className="rounded-md border border-blue-100 bg-white px-2 py-1">
                <div className="text-[8px] text-slate-400">产能</div>
                <div className="text-[12px] font-bold text-blue-700 font-num">{panelMetrics.capacityUtil}%</div>
              </div>
              <div className="rounded-md border border-emerald-100 bg-white px-2 py-1">
                <div className="text-[8px] text-slate-400">交付</div>
                <div className="text-[12px] font-bold text-emerald-700 font-num">{panelMetrics.promiseRate}%</div>
              </div>
              <div className="rounded-md border border-amber-100 bg-white px-2 py-1">
                <div className="text-[8px] text-slate-400">WIP</div>
                <div className="text-[12px] font-bold text-amber-700 font-num">4.2</div>
              </div>
            </div>
          </div>

          {/* Area 2: 工作中心 */}
          <div className="w-[210px] border-r border-slate-100 p-2.5">
            <div className="flex items-center justify-between text-[10px] mb-1.5">
              <span className="font-semibold text-slate-700">工作中心</span>
              {wcInfo && (wcInfo.overCapacity ? <span className="rounded-full bg-rose-50 px-1.5 py-0.5 text-[9px] text-rose-700">超产</span> : <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] text-emerald-700">正常</span>)}
            </div>
            {wcInfo && (
              <div className="text-[10px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-slate-700 font-semibold">{wcInfo.name}</span>
                  <span className="font-num text-slate-500">{wcInfo.scheduled}h / {wcInfo.available}h</span>
                </div>
                <div className="my-1.5 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <div className={`h-full rounded-full ${wcInfo.overCapacity ? "bg-rose-400" : "bg-blue-500"}`} style={{ width: `${Math.min(120, Number(wcInfo.scheduled) / wcInfo.available * 100)}%` }} />
                </div>
                <div className="grid grid-cols-2 gap-1 text-[9px]">
                  <div className="flex items-center justify-between"><span className="text-slate-400">剩余工时</span><span className="font-num text-slate-600">{wcInfo.remaining}h</span></div>
                  <div className="flex items-center justify-between"><span className="text-slate-400">可排数量</span><span className="font-num font-semibold text-blue-700">{wcInfo.remainingSchedulableQty.toLocaleString()}</span></div>
                </div>
              </div>
            )}
          </div>

          {/* Area 3: 批次信息 */}
          <div className="w-[240px] border-r border-slate-100 p-2.5">
            <div className="flex items-center justify-between text-[10px] mb-1.5">
              <span className="font-semibold text-slate-700">批次信息</span>
              {batchInfo && (batchInfo.canMeet ? <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] text-emerald-700">满足交付</span> : <span className="rounded-full bg-rose-50 px-1.5 py-0.5 text-[9px] text-rose-700">交付风险</span>)}
            </div>
            {batchInfo && (
              <div className="text-[10px]">
                <div className="font-num font-semibold text-slate-700 truncate mb-1">{batchInfo.batchNo}</div>
                <div className="grid grid-cols-4 gap-1.5">
                  <div><div className="text-[8px] text-slate-400">总数</div><div className="font-num text-slate-700 font-semibold">{batchInfo.orderQty.toLocaleString()}</div></div>
                  <div><div className="text-[8px] text-slate-400">工艺</div><div className="text-slate-700 font-semibold">{batchInfo.process}</div></div>
                  <div><div className="text-[8px] text-slate-400">已排</div><div className="font-num text-blue-700 font-semibold">{batchInfo.scheduled.toLocaleString()}</div></div>
                  <div><div className="text-[8px] text-slate-400">未排</div><div className="font-num text-amber-700 font-semibold">{batchInfo.unscheduled.toLocaleString()}</div></div>
                </div>
              </div>
            )}
          </div>

          {/* Area 4: 排产联动 */}
          <div className="flex-1 px-3 py-2.5 overflow-hidden min-w-0 bg-gradient-to-br from-white to-slate-50/80 flex gap-2">
            <div className="w-[78px] shrink-0 text-[11px] font-semibold text-slate-700 flex flex-col gap-1">
              <span>排产联动</span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-normal text-slate-500 truncate" title={selectedOrder.taskNo}>{selectedOrder.taskNo}</span>
              <button
                className="mt-auto h-6 px-2 rounded-md border border-slate-200 text-[10px] text-slate-700 bg-white hover:bg-slate-50 shadow-sm"
                onClick={() => selStart && applyLinkedSchedule(selectedOrder, selStart.col)}
              >
                联动重排
              </button>
            </div>
            {ganttData && (
              <div className="relative flex-1 min-h-0 overflow-hidden">
                {/* Markers */}
                <div className="absolute top-1 bottom-1 z-10" style={{ left: `${ganttData.getPos(ganttData.readyDate)}%` }}>
                  <div className="w-[1px] h-full bg-emerald-400 opacity-60" />
                  <div className="text-[8px] text-emerald-700 whitespace-nowrap absolute top-0 -translate-x-1/2 bg-white/90 rounded px-1">齐套 {ganttData.readyDate.slice(5)}</div>
                </div>
                <div className="absolute top-1 bottom-1 z-10" style={{ left: `${ganttData.getPos(ganttData.shipDate)}%` }}>
                  <div className={`w-[1px] h-full ${ganttData.shipOverdue ? "bg-rose-500" : "bg-slate-400"} opacity-60`} />
                  <div className={`text-[8px] whitespace-nowrap absolute top-0 -translate-x-1/2 bg-white/90 rounded px-1 ${ganttData.shipOverdue ? "text-rose-700 font-bold" : "text-slate-600"}`}>发运 {ganttData.shipDate.slice(5)}{ganttData.shipOverdue && " !"}</div>
                </div>
                {/* Process bars */}
                <div className="pt-4 space-y-0.5">
                  {relatedOrders.map((ro) => {
                    const left = ganttData.getPos(ro.startTime);
                    const right = ganttData.getPos(ro.endTime);
                    const width = Math.max(right - left, 4);
                    const isActive = ro.id === selectedOrder.id;
                    const colorMap: Record<string, string> = { "SMT-B": "bg-blue-500", "SMT-T": "bg-indigo-500", "AI": "bg-cyan-500", "MI": "bg-emerald-500", "老化": "bg-amber-500", "测试": "bg-violet-500" };
                    const bg = colorMap[ro.process] || "bg-gray-400";
                    const fmtTime = (t: string) => `${new Date(t).getMonth()+1}/${new Date(t).getDate()} ${t.slice(11,16)}`;
                    return (
                      <div key={ro.id} className={`relative h-[11px] group cursor-pointer rounded ${isActive ? "bg-slate-100/80" : ""}`} onClick={(e) => { setGanttPopup({ x: e.clientX, y: e.clientY, order: ro }); }}>
                        <div
                          className={`absolute h-[8px] top-[1.5px] rounded-full flex items-center justify-center px-1 text-[7px] leading-none text-white font-medium ${bg} ${isActive ? "ring-2 ring-slate-700 shadow-md" : "opacity-85"} overflow-hidden`}
                          style={{ left: `${left}%`, width: `${width}%` }}
                          title={`${ro.process} ${fmtTime(ro.startTime)} ~ ${fmtTime(ro.endTime)}`}
                        >
                          {ro.process}
                        </div>
                        {/* Time labels on hover */}
                        <span className="absolute text-[8px] text-slate-500 font-num opacity-0 group-hover:opacity-100 transition-opacity" style={{ left: `${left}%`, top: -10 }}>{fmtTime(ro.startTime)}</span>
                        <span className="absolute text-[8px] text-slate-500 font-num opacity-0 group-hover:opacity-100 transition-opacity" style={{ left: `${left + width}%`, top: -10, transform: "translateX(-100%)" }}>{fmtTime(ro.endTime)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Status bar */}
      <div className="shrink-0 h-6 px-4 bg-white border-t border-gray-200 flex items-center justify-between text-[10px] text-gray-500">
        <span>
          {selectedRowIds.size > 0 && <span className="mr-2">已选 <b className="text-gray-700">{selectedRowIds.size}</b> 条</span>}
          {activeColumnFilterCount > 0 && (
            <button
              className="mr-2 text-blue-600 hover:underline"
              onClick={e => { e.stopPropagation(); setColumnFilters({}); }}
            >
              列筛选 {activeColumnFilterCount} 项（点击清除）
            </button>
          )}
          {selStart && `行${selStart.row + 1} 列${selStart.col + 1}`}{selRect && (selRect.maxRow > selRect.minRow || selRect.maxCol > selRect.minCol) && ` · 区域 ${selRect.maxRow - selRect.minRow + 1}×${selRect.maxCol - selRect.minCol + 1}`}
        </span>
        <div className="flex items-center gap-4">
          <span>锁定: <b className="font-num text-gray-700">{lockedRowIds.size}</b></span>
          <span>人工调整: <b className="font-num text-gray-700">{manualCellKeys.size}</b></span>
          <span>联动调整: <b className="font-num text-gray-700">{linkedCellKeys.size}</b></span>
          {selStats && (<><span>求和: <b className="font-num text-gray-700">{selStats.sum}</b></span><span>计数: <b className="font-num text-gray-700">{selStats.cnt}</b></span><span>平均: <b className="font-num text-gray-700">{selStats.avg}</b></span></>)}
          <button
            className="h-5 px-2 rounded border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
            onClick={() => setShortcutHelpOpen(true)}
            title="快捷键帮助 (?)"
          >
            快捷键帮助 ?
          </button>
        </div>
      </div>

      <div className="fixed right-3 bottom-9 z-30 w-[220px] rounded-lg border border-gray-200 bg-white/95 shadow-lg">
        <div className="px-2 py-1 border-b border-gray-100 text-[10px] font-semibold text-gray-600 flex justify-between">
          <span>操作历史</span>
          <span className="text-gray-400">? 查看快捷键</span>
        </div>
        <div className="max-h-[110px] overflow-y-auto py-1">
          {operationLog.map((item, idx) => (
            <div key={`${item}-${idx}`} className="px-2 py-0.5 text-[10px] text-gray-500 truncate">{item}</div>
          ))}
        </div>
      </div>

      {shortcutHelpOpen && (
        <>
          <div className="fixed inset-0 z-40 bg-black/20" onClick={() => setShortcutHelpOpen(false)} />
          <div className="fixed left-1/2 top-1/2 z-50 w-[720px] max-w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-gray-200 bg-white shadow-2xl">
            <div className="h-11 px-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-gray-800">快捷键帮助</div>
                <div className="text-[10px] text-gray-400">输入框、下拉框聚焦时不会触发表格快捷键</div>
              </div>
              <button className="w-7 h-7 rounded hover:bg-gray-100 text-gray-400 text-lg" onClick={() => setShortcutHelpOpen(false)}>×</button>
            </div>
            <div className="grid grid-cols-2 gap-3 p-4">
              {shortcutGroups.map(group => (
                <div key={group.group} className="rounded-lg border border-gray-100 bg-gray-50/60 p-3">
                  <div className="text-xs font-semibold text-gray-700 mb-2">{group.group}</div>
                  <div className="space-y-1.5">
                    {group.items.map(item => (
                      <div key={`${group.group}-${item.keys}`} className="flex items-center justify-between gap-3 text-[11px]">
                        <span className="text-gray-600">{item.label}</span>
                        <kbd className="shrink-0 rounded border border-gray-200 bg-white px-1.5 py-0.5 font-num text-[10px] text-gray-600 shadow-sm">{item.keys}</kbd>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Fixed-column filter popup */}
      {filterPopup && (
        <div
          className="fixed z-50 w-[220px] rounded-lg border border-gray-200 bg-white shadow-lg p-2"
          style={{ left: filterPopup.x + 6, top: filterPopup.y + 6 }}
          onClick={e => e.stopPropagation()}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="text-[11px] font-semibold text-gray-700">{filterPopup.label}筛选</div>
            <button
              className="text-[10px] text-gray-400 hover:text-gray-600"
              onClick={() => setFilterPopup(null)}
            >
              关闭
            </button>
          </div>
          <input
            autoFocus
            className="w-full h-7 px-2 text-[11px] border border-gray-200 rounded outline-none focus:border-blue-400"
            placeholder={`输入${filterPopup.label}关键字`}
            value={columnFilters[filterPopup.key] || ""}
            onChange={e => setColumnFilter(filterPopup.key, e.target.value)}
            onKeyDown={e => { if (e.key === "Escape") setFilterPopup(null); }}
          />
          <div className="mt-2 max-h-[150px] overflow-y-auto border border-gray-100 rounded">
            {getColumnFilterOptions(filterPopup.key).map(option => (
              <button
                key={option}
                className={`w-full px-2 py-1 text-left text-[11px] hover:bg-blue-50 truncate ${columnFilters[filterPopup.key] === option ? "bg-blue-50 text-blue-700 font-medium" : "text-gray-600"}`}
                onClick={() => setColumnFilter(filterPopup.key, option)}
                title={option}
              >
                {option}
              </button>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between">
            <button
              className="h-6 px-2 text-[11px] rounded border border-gray-200 text-gray-500 hover:bg-gray-50"
              onClick={() => setColumnFilter(filterPopup.key, "")}
            >
              清除本列
            </button>
            <button
              className="h-6 px-2 text-[11px] rounded bg-blue-600 text-white hover:bg-blue-700"
              onClick={() => setFilterPopup(null)}
            >
              确定
            </button>
          </div>
        </div>
      )}

      {/* Context menu */}
      {ctxMenu.visible && (
        <div className="fixed z-50 bg-white border border-gray-200 rounded-lg shadow-lg py-1 min-w-[150px]" style={{ left: ctxMenu.x, top: ctxMenu.y }} onClick={e => e.stopPropagation()}>
          <button className="w-full px-3 py-1.5 text-left text-[11px] hover:bg-blue-50 flex justify-between" onClick={() => { handleCopy(); setCtxMenu(m => ({ ...m, visible: false })); }}>复制 <span className="text-gray-400">Ctrl+C</span></button>
          <button className="w-full px-3 py-1.5 text-left text-[11px] hover:bg-blue-50" onClick={() => { handlePaste(); setCtxMenu(m => ({ ...m, visible: false })); }}>粘贴 <span className="text-gray-400 float-right">Ctrl+V</span></button>
          <div className="border-t my-1 border-gray-100" />
          <button className="w-full px-3 py-1.5 text-left text-[11px] hover:bg-blue-50" onClick={ctxClear}>清空选区</button>
          <button className="w-full px-3 py-1.5 text-left text-[11px] hover:bg-blue-50" onClick={ctxDistribute}>平均分配</button>
          <button className="w-full px-3 py-1.5 text-left text-[11px] hover:bg-blue-50" onClick={() => { fillSelection(); setCtxMenu(m => ({ ...m, visible: false })); }}>填充首格</button>
          <button className="w-full px-3 py-1.5 text-left text-[11px] hover:bg-blue-50" onClick={() => { shiftSelection(1); setCtxMenu(m => ({ ...m, visible: false })); }}>顺延一班</button>
          <button className="w-full px-3 py-1.5 text-left text-[11px] hover:bg-blue-50" onClick={() => { shiftSelection(-1); setCtxMenu(m => ({ ...m, visible: false })); }}>提前一班</button>
          <button
            className="w-full px-3 py-1.5 text-left text-[11px] hover:bg-blue-50"
            onClick={() => {
              if (selStart && orders[selStart.row]) applyLinkedSchedule(orders[selStart.row], selStart.col);
              setCtxMenu(m => ({ ...m, visible: false }));
            }}
          >
            联动重排该批次
          </button>
          <div className="border-t my-1 border-gray-100" />
          <button
            className="w-full px-3 py-1.5 text-left text-[11px] hover:bg-blue-50"
            onClick={() => {
              if (selRect) {
                const ids = new Set<string>();
                for (let r = selRect.minRow; r <= selRect.maxRow; r++) if (orders[r]) ids.add(orders[r].id);
                setSelectedRowIds(ids);
              }
              setCtxMenu(m => ({ ...m, visible: false }));
            }}
          >
            选中涉及工单
          </button>
        </div>
      )}
      {/* Copied toast */}
      {copiedToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 px-3 py-1.5 bg-gray-800 text-white text-[11px] rounded shadow-lg z-50">已复制到剪贴板</div>
      )}
      {toast && (
        <div className={`fixed top-16 left-1/2 -translate-x-1/2 px-3 py-1.5 text-white text-[11px] rounded shadow-lg z-50 ${
          toast.type === "warning" ? "bg-amber-600" : toast.type === "success" ? "bg-green-600" : "bg-gray-800"
        }`}>
          {toast.message}
        </div>
      )}

      {/* Gantt popup */}
      {ganttPopup && (() => {
        const po = ganttPopup.order;
        const wc = po.workCenter;
        const schedDay = po.startTime.slice(0, 10);
        const fmtDay = `${new Date(schedDay).getMonth()+1}/${new Date(schedDay).getDate()}`;
        let wcHours = 0;
        orders.filter(o => o.workCenter === wc).forEach(o => { const s = Object.values(schedule[o.id] || {}).reduce((a, b) => a + b, 0); wcHours += s / o.uph; });
        const remainH = Math.max(0, 20 - wcHours);
        // Find orders on same workCenter scheduled on same day
        const dayOrders = orders.filter(o => o.workCenter === wc && o.startTime.slice(0, 10) <= schedDay && o.endTime.slice(0, 10) >= schedDay);
        return (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setGanttPopup(null)} />
            <div className="fixed z-50 bg-white border border-gray-200 rounded-lg shadow-lg p-2.5 text-[11px] w-[240px]" style={{ left: ganttPopup.x + 8, top: ganttPopup.y - 80 }}>
              <div className="flex justify-between mb-1"><span className="text-gray-500">生产批次号</span><span className="font-num font-medium">{po.taskNo}</span></div>
              <div className="flex justify-between mb-1"><span className="text-gray-500">工序</span><span>{po.process}</span></div>
              <div className="flex justify-between mb-1"><span className="text-gray-500">工作中心</span><span>{wc}</span></div>
              <div className="flex justify-between mb-1.5"><span className="text-gray-500">剩余可排工时</span><span className="font-num text-blue-700">{remainH.toFixed(1)}h</span></div>
              {dayOrders.length > 0 && (
                <>
                  <div className="border-t border-gray-100 pt-1.5 mb-1">
                    <span className="text-[10px] text-gray-400">{wc} {fmtDay} 排产明细</span>
                  </div>
                  <div className="space-y-0.5 max-h-[100px] overflow-y-auto">
                    {dayOrders.map(o => (
                      <div key={o.id} className="flex items-center gap-2 text-[10px] py-0.5">
                        <span className="text-gray-700 font-medium truncate flex-1">{o.productModel}</span>
                        <span className="font-num text-gray-600 shrink-0">{o.orderQty}</span>
                        <span className="text-gray-400 truncate max-w-[60px]">{o.customer}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </>
        );
      })()}
    </div>
  );
}
