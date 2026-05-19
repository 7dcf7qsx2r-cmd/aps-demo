import { useMemo } from "react";
import { createInitialSimulationSnapshot, type SimulationSnapshot } from "./DataGrid";

const PROCESS_ORDER = ["SMT-B", "SMT-T", "AI", "MI", "老化", "测试"];
const PROCESS_COLORS: Record<string, string> = {
  "SMT-B": "bg-blue-500",
  "SMT-T": "bg-indigo-500",
  AI: "bg-cyan-500",
  MI: "bg-emerald-500",
  老化: "bg-amber-500",
  测试: "bg-purple-500",
};

function pct(value: number) {
  return `${Math.round(value)}%`;
}

function shortDate(date: string) {
  const d = new Date(date);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export default function StatsDashboard({ snapshot }: { snapshot?: SimulationSnapshot | null }) {
  const data = snapshot || createInitialSimulationSnapshot();

  const metrics = useMemo(() => {
    const loadByWc: Record<string, number> = {};
    const loadByProcess: Record<string, number> = {};
    const loadByShift: Record<string, number> = {};
    let scheduledQty = 0;
    let remainingQty = 0;
    let overloadedShifts = 0;
    let idleShifts = 0;
    let lateOrders = 0;

    data.orders.forEach(order => {
      remainingQty += order.remainingQty;
      Object.entries(data.schedule[order.id] || {}).forEach(([shiftKey, qty]) => {
        if (qty <= 0) return;
        scheduledQty += qty;
        loadByWc[order.workCenter] = (loadByWc[order.workCenter] || 0) + qty;
        loadByProcess[order.process] = (loadByProcess[order.process] || 0) + qty;
        loadByShift[shiftKey] = (loadByShift[shiftKey] || 0) + qty;
      });
      const lastScheduledKey = Object.entries(data.schedule[order.id] || {})
        .filter(([, qty]) => qty > 0)
        .map(([key]) => key)
        .sort((a, b) => data.shiftCols.findIndex(col => col.key === b) - data.shiftCols.findIndex(col => col.key === a))[0];
      const lastDate = data.shiftCols.find(col => col.key === lastScheduledKey)?.date || order.endTime.slice(0, 10);
      if (lastDate > order.promiseShipDate) lateOrders++;
    });

    const workCenters = Array.from(new Set(data.orders.map(order => order.workCenter)));
    workCenters.forEach(wc => {
      data.shiftCols.slice(0, 20).forEach(col => {
        const load = data.orders
          .filter(order => order.workCenter === wc)
          .reduce((sum, order) => sum + (data.schedule[order.id]?.[col.key] || 0), 0);
        if (load === 0) idleShifts++;
        if (load > (data.wcCapacity[wc] || 0)) overloadedShifts++;
      });
    });

    const totalCapacity = workCenters.reduce((sum, wc) => sum + (data.wcCapacity[wc] || 0) * data.shiftCols.slice(0, 20).length, 0);
    const capacityUtil = totalCapacity > 0 ? scheduledQty / totalCapacity * 100 : 0;
    const promiseRate = data.orders.length > 0 ? (data.orders.length - lateOrders) / data.orders.length * 100 : 100;
    const completionRate = scheduledQty + remainingQty > 0 ? scheduledQty / (scheduledQty + remainingQty) * 100 : 0;
    const balanceScore = Math.max(0, 100 - overloadedShifts * 3 - idleShifts * 0.5);
    const healthScore = Math.round(capacityUtil * 0.28 + promiseRate * 0.34 + completionRate * 0.18 + balanceScore * 0.2);

    const wcRows = workCenters.map(wc => {
      const capacity = (data.wcCapacity[wc] || 0) * data.shiftCols.slice(0, 20).length;
      const used = loadByWc[wc] || 0;
      const util = capacity > 0 ? used / capacity * 100 : 0;
      return { wc, used, capacity, util };
    }).sort((a, b) => b.util - a.util);

    const processRows = PROCESS_ORDER.map(process => ({
      process,
      qty: loadByProcess[process] || 0,
      ratio: scheduledQty > 0 ? (loadByProcess[process] || 0) / scheduledQty * 100 : 0,
    }));

    const trendRows = data.shiftCols.slice(0, 14).map(col => ({
      label: `${shortDate(col.date)} ${col.shift}`,
      qty: loadByShift[col.key] || 0,
    }));
    const maxTrendQty = Math.max(1, ...trendRows.map(row => row.qty));

    return {
      scheduledQty,
      overloadedShifts,
      idleShifts,
      lateOrders,
      capacityUtil,
      promiseRate,
      completionRate,
      balanceScore,
      healthScore,
      wcRows,
      processRows,
      trendRows,
      maxTrendQty,
    };
  }, [data]);

  const healthColor = metrics.healthScore >= 85 ? "text-emerald-300" : metrics.healthScore >= 70 ? "text-amber-200" : "text-red-300";

  return (
    <div className="flex-1 min-h-0 overflow-auto bg-[#08111f] text-white">
      <div className="min-h-full bg-[radial-gradient(circle_at_top_left,rgba(37,99,235,0.28),transparent_36%),radial-gradient(circle_at_top_right,rgba(20,184,166,0.18),transparent_32%)] p-5">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-[0.32em] text-cyan-300">APS Command Center</div>
            <h2 className="mt-1 text-2xl font-bold">排产指标统计看板</h2>
            <p className="mt-1 text-xs text-slate-300">从表格排程快照自动汇总交付、产能、负载均衡、空产与超产风险。</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/10 px-5 py-3 text-right shadow-2xl">
            <div className="text-[10px] text-slate-300">综合排产健康度</div>
            <div className={`mt-1 text-4xl font-black font-num ${healthColor}`}>{metrics.healthScore}</div>
            <div className="text-[10px] text-slate-400">满分 100</div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-4 gap-4">
          <KpiCard label="已排总数量" value={metrics.scheduledQty.toLocaleString()} hint="件" tone="cyan" />
          <KpiCard label="产能利用率" value={pct(metrics.capacityUtil)} hint="20 个班次窗口" tone={metrics.capacityUtil > 100 ? "red" : "blue"} />
          <KpiCard label="承诺满足率" value={pct(metrics.promiseRate)} hint={`${metrics.lateOrders} 单有延期风险`} tone={metrics.promiseRate >= 90 ? "emerald" : "amber"} />
          <KpiCard label="负载均衡分" value={pct(metrics.balanceScore)} hint={`${metrics.overloadedShifts} 超产 / ${metrics.idleShifts} 空产`} tone={metrics.balanceScore >= 80 ? "emerald" : "amber"} />
        </div>

        <div className="mt-5 grid grid-cols-[1.15fr_0.85fr] gap-4">
          <section className="rounded-2xl border border-white/10 bg-white/[0.08] p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold">产线负载热力排行</h3>
                <p className="text-[10px] text-slate-400">按当前窗口利用率排序，红色代表超产风险。</p>
              </div>
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] text-slate-300">Top {metrics.wcRows.length}</span>
            </div>
            <div className="mt-4 space-y-3">
              {metrics.wcRows.map(row => (
                <div key={row.wc}>
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-100">{row.wc}</span>
                    <span className={`font-num ${row.util > 100 ? "text-red-300" : row.util < 55 ? "text-amber-200" : "text-cyan-200"}`}>
                      {pct(row.util)} · {row.used.toLocaleString()} / {row.capacity.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full ${row.util > 100 ? "bg-red-400" : row.util < 55 ? "bg-amber-300" : "bg-cyan-400"}`}
                      style={{ width: `${Math.min(130, row.util)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[0.08] p-4 shadow-2xl">
            <h3 className="text-sm font-semibold">工序产量结构</h3>
            <p className="text-[10px] text-slate-400">用于判断瓶颈是否集中在某个工序段。</p>
            <div className="mt-5 flex h-52 items-end gap-3">
              {metrics.processRows.map(row => (
                <div key={row.process} className="flex flex-1 flex-col items-center gap-2">
                  <div className="flex h-36 w-full items-end rounded-t-lg bg-white/5">
                    <div
                      className={`w-full rounded-t-lg ${PROCESS_COLORS[row.process] || "bg-slate-500"}`}
                      style={{ height: `${Math.max(4, row.ratio)}%` }}
                      title={`${row.process}: ${row.qty.toLocaleString()} 件`}
                    />
                  </div>
                  <div className="text-[10px] text-slate-300">{row.process}</div>
                  <div className="font-num text-[10px] text-slate-400">{pct(row.ratio)}</div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="mt-5 grid grid-cols-[0.9fr_1.1fr] gap-4">
          <section className="rounded-2xl border border-white/10 bg-white/[0.08] p-4 shadow-2xl">
            <h3 className="text-sm font-semibold">执行风险雷达</h3>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <RiskTile label="超产能班次" value={metrics.overloadedShifts} status={metrics.overloadedShifts > 0 ? "需处理" : "正常"} tone={metrics.overloadedShifts > 0 ? "red" : "emerald"} />
              <RiskTile label="空产班次" value={metrics.idleShifts} status={metrics.idleShifts > 8 ? "需补齐" : "可接受"} tone={metrics.idleShifts > 8 ? "amber" : "emerald"} />
              <RiskTile label="延期风险工单" value={metrics.lateOrders} status={metrics.lateOrders > 0 ? "需重排" : "正常"} tone={metrics.lateOrders > 0 ? "red" : "emerald"} />
              <RiskTile label="排程完成率" value={Math.round(metrics.completionRate)} suffix="%" status="持续跟踪" tone="cyan" />
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[0.08] p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold">班次产出趋势</h3>
                <p className="text-[10px] text-slate-400">前 14 个班次的计划产量。</p>
              </div>
              <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2.5 py-1 text-[10px] text-cyan-200">Shift Output</span>
            </div>
            <div className="mt-5 flex h-44 items-end gap-2">
              {metrics.trendRows.map(row => (
                <div key={row.label} className="group flex flex-1 flex-col items-center gap-2">
                  <div className="relative flex h-32 w-full items-end rounded-t bg-white/5">
                    <div
                      className="w-full rounded-t bg-gradient-to-t from-blue-500 to-cyan-300"
                      style={{ height: `${Math.max(3, row.qty / metrics.maxTrendQty * 100)}%` }}
                    />
                    <div className="absolute -top-7 left-1/2 hidden -translate-x-1/2 rounded bg-slate-950 px-2 py-1 text-[10px] text-white shadow group-hover:block">
                      {row.qty.toLocaleString()}
                    </div>
                  </div>
                  <div className="h-8 rotate-45 whitespace-nowrap text-[9px] text-slate-400">{row.label}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function KpiCard({ label, value, hint, tone }: { label: string; value: string; hint: string; tone: "cyan" | "blue" | "emerald" | "amber" | "red" }) {
  const toneCls = {
    cyan: "from-cyan-400/20 to-cyan-500/5 text-cyan-200 border-cyan-300/20",
    blue: "from-blue-400/20 to-blue-500/5 text-blue-200 border-blue-300/20",
    emerald: "from-emerald-400/20 to-emerald-500/5 text-emerald-200 border-emerald-300/20",
    amber: "from-amber-400/20 to-amber-500/5 text-amber-100 border-amber-300/20",
    red: "from-red-400/20 to-red-500/5 text-red-200 border-red-300/20",
  }[tone];

  return (
    <div className={`rounded-2xl border bg-gradient-to-br ${toneCls} p-4 shadow-2xl`}>
      <div className="text-[10px] text-slate-300">{label}</div>
      <div className="mt-2 text-3xl font-black font-num">{value}</div>
      <div className="mt-1 text-[10px] text-slate-400">{hint}</div>
    </div>
  );
}

function RiskTile({ label, value, suffix = "", status, tone }: { label: string; value: number; suffix?: string; status: string; tone: "cyan" | "emerald" | "amber" | "red" }) {
  const color = {
    cyan: "text-cyan-200 bg-cyan-400/10 border-cyan-300/20",
    emerald: "text-emerald-200 bg-emerald-400/10 border-emerald-300/20",
    amber: "text-amber-100 bg-amber-400/10 border-amber-300/20",
    red: "text-red-200 bg-red-400/10 border-red-300/20",
  }[tone];

  return (
    <div className={`rounded-xl border p-3 ${color}`}>
      <div className="text-[10px] text-slate-300">{label}</div>
      <div className="mt-1 text-2xl font-black font-num">{value}{suffix}</div>
      <div className="mt-1 text-[10px] opacity-80">{status}</div>
    </div>
  );
}
