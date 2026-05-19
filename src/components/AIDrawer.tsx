import { useState } from "react";
import type { SimulationApplyPayload, SimulationSnapshot } from "./DataGrid";
import { calculateMetrics, runSimulation, type SimulationCandidate } from "../lib/simulation";

interface Props {
  open: boolean;
  onClose: () => void;
  snapshot: SimulationSnapshot | null;
  onApplyCandidate: (payload: SimulationApplyPayload) => void;
}

export default function AIDrawer({ open, onClose, snapshot, onApplyCandidate }: Props) {
  const [weights, setWeights] = useState({ utilization: 40, ontime: 35, wip: 25 });
  const [instruction, setInstruction] = useState("");
  const [candidates, setCandidates] = useState<SimulationCandidate[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const total = weights.utilization + weights.ontime + weights.wip;
  const isOverLimit = total > 100;
  const currentMetrics = snapshot ? calculateMetrics(snapshot, snapshot.schedule) : null;
  const selected = candidates.find(c => c.id === selectedId) || candidates[0];

  const updateWeight = (key: keyof typeof weights, val: number) => {
    setWeights(prev => ({ ...prev, [key]: Math.max(0, Math.min(100, val)) }));
  };

  const startSimulation = () => {
    if (!snapshot || isOverLimit) return;
    const result = runSimulation(snapshot, weights, instruction);
    setCandidates(result);
    setSelectedId(result[0]?.id ?? null);
  };

  const applySelected = () => {
    if (!selected) return;
    onApplyCandidate({
      id: selected.id,
      name: selected.name,
      schedule: selected.schedule,
      changedCells: selected.changedCells,
    });
    onClose();
  };

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/20 z-40" onClick={onClose} />
      {/* Drawer */}
      <div className="fixed top-0 right-0 h-full w-[420px] bg-white shadow-xl z-50 flex flex-col">
        {/* Header */}
        <div className="h-12 flex items-center justify-between px-4 border-b border-gray-200 shrink-0">
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            <span className="text-sm font-semibold text-gray-800">AI仿真</span>
          </div>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-400 text-lg">×</button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* Section 1: Metrics */}
          <div>
            <h4 className="text-xs font-semibold text-gray-700 mb-3 flex items-center gap-1">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
              排产指标
            </h4>
            <div className="grid grid-cols-2 gap-2">
              <Metric label="产能利用率" value={`${currentMetrics?.utilization ?? 0}%`} />
              <Metric label="承诺满足率" value={`${currentMetrics?.ontime ?? 0}%`} />
              <Metric label="超产能点" value={`${currentMetrics?.overloadCount ?? 0}`} warn={(currentMetrics?.overloadCount ?? 0) > 0} />
              <Metric label="锁定任务" value={`${snapshot?.lockedRowIds.length ?? 0}`} />
            </div>
          </div>

          {/* Section 2: Weights */}
          <div>
            <h4 className="text-xs font-semibold text-gray-700 mb-3 flex items-center gap-1">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg>
              指标权重设置
              <span className="text-[10px] text-gray-400 ml-1">(总分100)</span>
            </h4>

            <div className="space-y-3">
              <WeightRow label="产能利用率" value={weights.utilization} onChange={v => updateWeight("utilization", v)} />
              <WeightRow label="承诺满足率" value={weights.ontime} onChange={v => updateWeight("ontime", v)} />
              <WeightRow label="WIP周转率" value={weights.wip} onChange={v => updateWeight("wip", v)} />
            </div>

            {/* Total */}
            <div className={`mt-3 flex items-center justify-between px-3 py-2 rounded-lg border ${isOverLimit ? "bg-red-50 border-red-200" : "bg-blue-50 border-blue-200"}`}>
              <span className="text-[11px] text-gray-600">权重总计</span>
              <span className={`text-sm font-bold font-num ${isOverLimit ? "text-red-600" : "text-blue-700"}`}>{total} / 100</span>
            </div>
            {isOverLimit && <p className="text-[10px] text-red-500 mt-1 px-1">权重总值超过100，请调整</p>}
          </div>

          {/* Section 3: Natural language intent */}
          <div>
            <h4 className="text-xs font-semibold text-gray-700 mb-2">仿真指令</h4>
            <textarea
              value={instruction}
              onChange={e => setInstruction(e.target.value)}
              placeholder="例如：优先保交付；尽量均衡产能；少动人工调整过的任务"
              className="w-full h-16 px-2 py-1.5 text-[11px] border border-gray-200 rounded outline-none focus:border-blue-400 resize-none"
            />
            <div className="mt-1 text-[10px] text-gray-400">Demo 先用关键词模拟 LLM 意图解析，后续可替换为真实 LLM。</div>
          </div>

          {/* Section 4: Candidates */}
          <div>
            <h4 className="text-xs font-semibold text-gray-700 mb-2">候选方案</h4>
            {candidates.length === 0 ? (
              <div className="rounded-lg border border-dashed border-gray-200 p-4 text-center text-[11px] text-gray-400">
                点击“开始仿真”后生成方案 A/B/C
              </div>
            ) : (
              <div className="space-y-2">
                {candidates.map(candidate => (
                  <button
                    key={candidate.id}
                    onClick={() => setSelectedId(candidate.id)}
                    className={`w-full text-left rounded-lg border p-3 hover:border-blue-300 ${selected?.id === candidate.id ? "border-blue-400 bg-blue-50" : "border-gray-200 bg-white"}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="text-[12px] font-semibold text-gray-800">{candidate.name}</div>
                      <div className="text-lg font-bold font-num text-blue-700">{candidate.score}</div>
                    </div>
                    <div className="grid grid-cols-4 gap-1 mt-2 text-[10px]">
                      <SmallMetric label="利用率" value={`${candidate.metrics.utilization}%`} />
                      <SmallMetric label="准交" value={`${candidate.metrics.ontime}%`} />
                      <SmallMetric label="超产能" value={`${candidate.metrics.overloadCount}`} />
                      <SmallMetric label="影响任务" value={`${candidate.metrics.changedTaskCount}`} />
                    </div>
                    <div className="mt-2 text-[10px] text-gray-500 space-y-0.5">
                      {candidate.explanations.map(item => <div key={item}>· {item}</div>)}
                      {candidate.warnings.slice(0, 2).map(item => <div key={item} className="text-amber-600">· {item}</div>)}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-200 flex gap-2 shrink-0">
          <button
            className="flex-1 h-8 text-[11px] bg-blue-600 text-white rounded hover:bg-blue-700 font-medium disabled:opacity-50"
            disabled={isOverLimit || !snapshot}
            onClick={startSimulation}
          >
            开始仿真
          </button>
          <button
            className="flex-1 h-8 text-[11px] bg-green-600 text-white rounded hover:bg-green-700 font-medium disabled:opacity-50"
            disabled={!selected}
            onClick={applySelected}
          >
            应用方案
          </button>
          <button onClick={onClose} className="flex-1 h-8 text-[11px] border border-gray-300 text-gray-600 rounded hover:bg-gray-50">关闭</button>
        </div>
      </div>
    </>
  );
}

function Metric({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className={`py-2 px-3 rounded-lg border ${warn ? "bg-red-50 border-red-100" : "bg-gray-50 border-gray-100"}`}>
      <div className="text-[10px] text-gray-500">{label}</div>
      <div className={`text-sm font-semibold font-num ${warn ? "text-red-600" : "text-gray-800"}`}>{value}</div>
    </div>
  );
}

function SmallMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded bg-white/70 px-1.5 py-1">
      <div className="text-gray-400">{label}</div>
      <div className="font-num text-gray-700">{value}</div>
    </div>
  );
}

function WeightRow({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-[11px] text-gray-600 w-20 shrink-0">{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        onChange={e => onChange(Number(e.target.value))}
        className="flex-1 h-1.5 accent-blue-600"
      />
      <input
        type="number"
        min={0}
        max={100}
        value={value}
        onChange={e => onChange(Number(e.target.value) || 0)}
        className="w-12 h-6 text-center text-[11px] border border-gray-200 rounded font-num outline-none focus:border-blue-400"
      />
    </div>
  );
}
