import { useMemo, useState } from "react";
import {
  createInitialSimulationSnapshot,
  type Order,
  type Schedule,
  type ShiftCol,
  type SimulationSnapshot,
} from "./DataGrid";

const SHIFT_WIDTH = 104;
const ROW_HEIGHT = 78;
const VISIBLE_SHIFTS = 20;
const PROCESS_COLOR: Record<string, string> = {
  "SMT-B": "from-blue-500 to-blue-600",
  "SMT-T": "from-indigo-500 to-indigo-600",
  AI: "from-cyan-500 to-cyan-600",
  MI: "from-emerald-500 to-emerald-600",
  老化: "from-amber-500 to-orange-500",
  测试: "from-purple-500 to-fuchsia-500",
};

type GanttBar = {
  id: string;
  order: Order;
  workCenter: string;
  startCol: number;
  endCol: number;
  qty: number;
  loadRate: number;
  overCapacity: boolean;
};

function shortDate(date: string) {
  const d = new Date(date);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function getScheduledBars(orders: Order[], schedule: Schedule, shiftCols: ShiftCol[], capacity: Record<string, number>) {
  const bars: GanttBar[] = [];
  orders.forEach(order => {
    const row = schedule[order.id] || {};
    const scheduled = Object.entries(row)
      .map(([key, qty]) => ({ col: shiftCols.findIndex(c => c.key === key), qty }))
      .filter(item => item.col >= 0 && item.qty > 0)
      .sort((a, b) => a.col - b.col);
    if (scheduled.length === 0) return;

    let start = scheduled[0].col;
    let end = scheduled[0].col;
    let qty = scheduled[0].qty;
    for (let i = 1; i <= scheduled.length; i++) {
      const item = scheduled[i];
      if (item && item.col === end + 1) {
        end = item.col;
        qty += item.qty;
        continue;
      }
      const avgLoad = qty / Math.max(1, end - start + 1);
      bars.push({
        id: `${order.id}-${start}-${end}`,
        order,
        workCenter: order.workCenter,
        startCol: start,
        endCol: end,
        qty,
        loadRate: avgLoad / Math.max(1, capacity[order.workCenter] || order.uph * 10),
        overCapacity: avgLoad > (capacity[order.workCenter] || order.uph * 10),
      });
      if (item) {
        start = item.col;
        end = item.col;
        qty = item.qty;
      }
    }
  });
  return bars;
}

export default function GanttChart({
  snapshot,
  onSelectOrder,
}: {
  snapshot?: SimulationSnapshot | null;
  onSelectOrder: (id: string) => void;
}) {
  const data = snapshot || createInitialSimulationSnapshot();
  const [selectedWorkCenter, setSelectedWorkCenter] = useState("全部");
  const visibleShiftCols = data.shiftCols.slice(0, VISIBLE_SHIFTS);

  const workCenters = useMemo(
    () => Array.from(new Set(data.orders.map(order => order.workCenter))).sort((a, b) => a.localeCompare(b)),
    [data.orders],
  );

  const bars = useMemo(
    () => getScheduledBars(data.orders, data.schedule, data.shiftCols, data.wcCapacity),
    [data.orders, data.schedule, data.shiftCols, data.wcCapacity],
  );

  const loads = useMemo(() => {
    const result: Record<string, Record<string, number>> = {};
    data.orders.forEach(order => {
      Object.entries(data.schedule[order.id] || {}).forEach(([shiftKey, qty]) => {
        result[order.workCenter] ||= {};
        result[order.workCenter][shiftKey] = (result[order.workCenter][shiftKey] || 0) + qty;
      });
    });
    return result;
  }, [data.orders, data.schedule]);

  const visibleWorkCenters = selectedWorkCenter === "全部" ? workCenters : workCenters.filter(wc => wc === selectedWorkCenter);
  const totalWidth = visibleShiftCols.length * SHIFT_WIDTH;
  const activeBars = bars.filter(bar => visibleWorkCenters.includes(bar.workCenter) && bar.startCol < visibleShiftCols.length);
  const overloadedCount = visibleWorkCenters.reduce((sum, wc) => (
    sum + visibleShiftCols.filter(col => (loads[wc]?.[col.key] || 0) > (data.wcCapacity[wc] || 0)).length
  ), 0);
  const idleCount = visibleWorkCenters.reduce((sum, wc) => (
    sum + visibleShiftCols.filter(col => (loads[wc]?.[col.key] || 0) === 0).length
  ), 0);
  const scheduledQty = activeBars.reduce((sum, bar) => sum + bar.qty, 0);
  const avgUtil = visibleWorkCenters.length > 0
    ? Math.round(visibleWorkCenters.reduce((sum, wc) => {
      const used = visibleShiftCols.reduce((s, col) => s + (loads[wc]?.[col.key] || 0), 0);
      const cap = visibleShiftCols.length * (data.wcCapacity[wc] || 1);
      return sum + used / cap;
    }, 0) / visibleWorkCenters.length * 100)
    : 0;

  return (
    <div className="flex-1 min-h-0 overflow-hidden bg-slate-950 text-white">
      <div className="h-full flex flex-col">
        <div className="shrink-0 border-b border-white/10 bg-gradient-to-r from-slate-950 via-slate-900 to-blue-950 px-5 py-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-[11px] uppercase tracking-[0.28em] text-cyan-300">Workshop Readonly Schedule</div>
              <h2 className="mt-1 text-xl font-semibold">车间执行甘特图</h2>
              <p className="mt-1 text-xs text-slate-300">只读展示表格排程：看车间、看产线、看时间、看数量、看超产能和空产。</p>
            </div>
            <div className="flex items-center gap-2">
              <select
                className="h-8 rounded-lg border border-white/15 bg-white/10 px-3 text-xs text-white outline-none"
                value={selectedWorkCenter}
                onChange={e => setSelectedWorkCenter(e.target.value)}
              >
                <option className="text-slate-800" value="全部">全部车间/产线</option>
                {workCenters.map(wc => <option className="text-slate-800" key={wc} value={wc}>{wc}</option>)}
              </select>
              <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-[11px] text-emerald-200">实时来自表格排程</span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-3">
            <div className="rounded-xl border border-white/10 bg-white/10 p-3">
              <div className="text-[10px] text-slate-300">已排数量</div>
              <div className="mt-1 text-2xl font-bold font-num">{scheduledQty.toLocaleString()}</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/10 p-3">
              <div className="text-[10px] text-slate-300">平均产能利用率</div>
              <div className={`mt-1 text-2xl font-bold font-num ${avgUtil > 100 ? "text-red-300" : avgUtil < 55 ? "text-amber-200" : "text-cyan-200"}`}>{avgUtil}%</div>
            </div>
            <div className="rounded-xl border border-red-400/25 bg-red-400/10 p-3">
              <div className="text-[10px] text-red-100">超产班次</div>
              <div className="mt-1 text-2xl font-bold font-num text-red-200">{overloadedCount}</div>
            </div>
            <div className="rounded-xl border border-amber-400/25 bg-amber-400/10 p-3">
              <div className="text-[10px] text-amber-100">空产班次</div>
              <div className="mt-1 text-2xl font-bold font-num text-amber-100">{idleCount}</div>
            </div>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-auto">
          <div className="flex min-w-max">
            <div className="sticky left-0 z-20 w-[250px] shrink-0 border-r border-white/10 bg-slate-950">
              <div className="h-[56px] border-b border-white/10 px-4 py-2">
                <div className="text-xs font-semibold">车间 / 产线</div>
                <div className="text-[10px] text-slate-400">负载、空产、超产状态</div>
              </div>
              {visibleWorkCenters.map(wc => {
                const used = visibleShiftCols.reduce((sum, col) => sum + (loads[wc]?.[col.key] || 0), 0);
                const cap = visibleShiftCols.length * (data.wcCapacity[wc] || 1);
                const util = Math.round(used / cap * 100);
                const empty = visibleShiftCols.filter(col => (loads[wc]?.[col.key] || 0) === 0).length;
                const over = visibleShiftCols.some(col => (loads[wc]?.[col.key] || 0) > (data.wcCapacity[wc] || 0));
                return (
                  <div key={wc} className="border-b border-white/10 px-4 py-3" style={{ height: ROW_HEIGHT }}>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">{wc}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] ${over ? "bg-red-400/20 text-red-200" : empty > 3 ? "bg-amber-400/20 text-amber-100" : "bg-emerald-400/20 text-emerald-200"}`}>
                        {over ? "超产" : empty > 3 ? "有空产" : "正常"}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div className={`h-full rounded-full ${util > 100 ? "bg-red-400" : util < 55 ? "bg-amber-300" : "bg-cyan-300"}`} style={{ width: `${Math.min(130, util)}%` }} />
                    </div>
                    <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                      <span>利用率 {util}%</span>
                      <span>空产 {empty} 班</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ width: totalWidth }} className="relative">
              <div className="sticky top-0 z-10 flex h-[56px] border-b border-white/10 bg-slate-900/95 backdrop-blur">
                {visibleShiftCols.map(col => (
                  <div key={col.key} className="border-r border-white/10 px-2 py-2 text-center" style={{ width: SHIFT_WIDTH }}>
                    <div className="text-[11px] font-semibold text-slate-100">{shortDate(col.date)}</div>
                    <div className={`mt-0.5 text-[10px] ${col.shift === "白" ? "text-sky-200" : "text-indigo-200"}`}>{col.shift}班</div>
                  </div>
                ))}
              </div>

              <div className="relative">
                {visibleWorkCenters.map((wc, rowIdx) => (
                  <div key={wc} className={`relative border-b border-white/10 ${rowIdx % 2 ? "bg-white/[0.03]" : "bg-transparent"}`} style={{ height: ROW_HEIGHT }}>
                    {visibleShiftCols.map((col, colIdx) => {
                      const load = loads[wc]?.[col.key] || 0;
                      const cap = data.wcCapacity[wc] || 1;
                      const over = load > cap;
                      const idle = load === 0;
                      return (
                        <div
                          key={`${wc}-${col.key}`}
                          className={`absolute top-0 h-full border-r border-white/10 ${over ? "bg-red-500/15" : idle ? "bg-amber-300/8" : ""}`}
                          style={{ left: colIdx * SHIFT_WIDTH, width: SHIFT_WIDTH }}
                          title={`${wc} ${shortDate(col.date)} ${col.shift}班：${load.toLocaleString()} / ${cap.toLocaleString()}`}
                        >
                          {over && <div className="absolute right-1 top-1 rounded bg-red-500/80 px-1 text-[9px] text-white">超</div>}
                          {idle && <div className="absolute right-1 bottom-1 rounded bg-amber-300/20 px-1 text-[9px] text-amber-100">空</div>}
                        </div>
                      );
                    })}
                  </div>
                ))}

                {activeBars.map(bar => {
                  const row = visibleWorkCenters.indexOf(bar.workCenter);
                  const left = bar.startCol * SHIFT_WIDTH + 8;
                  const width = Math.max(86, (bar.endCol - bar.startCol + 1) * SHIFT_WIDTH - 16);
                  const color = PROCESS_COLOR[bar.order.process] || "from-slate-500 to-slate-600";
                  return (
                    <button
                      key={bar.id}
                      className={`absolute rounded-xl bg-gradient-to-r ${color} px-3 py-2 text-left shadow-lg shadow-black/20 ring-1 ring-white/15 hover:scale-[1.01] hover:ring-white/40 transition ${bar.overCapacity ? "outline outline-2 outline-red-300" : ""}`}
                      style={{ left, width, top: row * ROW_HEIGHT + 12, height: ROW_HEIGHT - 24 }}
                      onClick={() => onSelectOrder(bar.order.id)}
                      title={`${bar.order.taskNo} / ${bar.order.batchNo}：${bar.qty.toLocaleString()} 件`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold">{bar.order.taskNo}</span>
                        <span className="rounded bg-white/20 px-1.5 py-0.5 text-[9px]">{bar.order.process}</span>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-white/85">
                        <span className="truncate">{bar.order.productModel}</span>
                        <span className="font-num">{bar.qty.toLocaleString()} 件</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="shrink-0 border-t border-white/10 bg-slate-950 px-5 py-2 text-[11px] text-slate-300 flex items-center gap-4">
          <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded bg-cyan-400" />正常排产</span>
          <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded bg-red-400" />超产能班次</span>
          <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded bg-amber-300" />空产班次</span>
          <span className="ml-auto">只读视图：车间执行人员可查看，不可拖拽修改。</span>
        </div>
      </div>
    </div>
  );
}
