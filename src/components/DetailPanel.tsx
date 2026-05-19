import { WorkOrder } from "../data/mockData";

export default function DetailPanel({ order, onClose }: { order: WorkOrder | null; onClose: () => void }) {
  if (!order) return null;

  const priorityMap = { high: { label: "高", cls: "bg-red-50 text-red-700 border-red-200" }, medium: { label: "中", cls: "bg-amber-50 text-amber-700 border-amber-200" }, low: { label: "低", cls: "bg-green-50 text-green-700 border-green-200" } };
  const statusMap = { pending: { label: "待排产", cls: "bg-gray-100 text-gray-600" }, in_progress: { label: "生产中", cls: "bg-blue-50 text-blue-700" }, completed: { label: "已完成", cls: "bg-green-50 text-green-700" } };
  const p = priorityMap[order.priority];
  const s = statusMap[order.status];

  return (
    <aside className="w-[380px] h-full bg-white border-l border-gray-200 flex flex-col shrink-0 overflow-hidden">
      {/* Header */}
      <div className="h-12 flex items-center justify-between px-4 border-b border-gray-100">
        <h3 className="text-sm font-semibold text-gray-800">工单详情</h3>
        <button onClick={onClose} className="w-6 h-6 flex items-center justify-center rounded hover:bg-gray-100 text-gray-400 text-lg">×</button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* ID & Status */}
        <div className="flex items-center justify-between">
          <span className="font-num text-base font-bold text-gray-900">{order.id}</span>
          <span className={`text-[10px] px-2 py-0.5 rounded border ${s.cls}`}>{s.label}</span>
        </div>

        {/* Progress */}
        <div>
          <div className="flex justify-between text-xs text-gray-500 mb-1">
            <span>生产进度</span>
            <span className="font-num">{order.progress}%</span>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${order.progress}%` }} />
          </div>
        </div>

        {/* Fields */}
        <div className="space-y-3">
          <Row label="产品" value={order.product} />
          <Row label="型号" value={order.model} />
          <Row label="数量" value={<span className="font-num">{order.qty.toLocaleString()}</span>} />
          <Row label="优先级" value={<span className={`text-[10px] px-2 py-0.5 rounded border ${p.cls}`}>{p.label}</span>} />
          <Row label="交期" value={<span className="font-num">{order.dueDate}</span>} />
          <Row label="线体" value={order.line} />
          <Row label="工序" value={order.process} />
          <Row label="UPH" value={<span className="font-num">{order.uph}</span>} />
          <Row label="计划开始" value={<span className="font-num text-xs">{order.scheduledStart}</span>} />
          <Row label="计划结束" value={<span className="font-num text-xs">{order.scheduledEnd}</span>} />
        </div>
      </div>

      {/* Actions */}
      <div className="p-4 border-t border-gray-100 flex gap-2">
        <button className="flex-1 h-8 text-xs bg-blue-600 text-white rounded hover:bg-blue-700 font-medium">编辑排程</button>
        <button className="flex-1 h-8 text-xs border border-gray-300 text-gray-600 rounded hover:bg-gray-50">指派线体</button>
      </div>
    </aside>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-gray-500">{label}</span>
      <span className="text-sm text-gray-800">{value}</span>
    </div>
  );
}
