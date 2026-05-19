export default function StatusBar({ selectedCount, totalCount }: { selectedCount: number; totalCount: number }) {
  return (
    <div className="h-8 flex items-center justify-between px-4 bg-white border-t border-gray-200 text-[11px] text-gray-500 shrink-0">
      <div className="flex gap-4">
        <span>共 <b className="text-gray-700">{totalCount}</b> 条工单</span>
        {selectedCount > 0 && <span>已选 <b className="text-gray-700">{selectedCount}</b> 条</span>}
      </div>
      <div className="flex gap-4">
        <span>数据更新: <b className="text-gray-700 font-num">2026-05-19 09:35</b></span>
        <span className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
          已连接
        </span>
      </div>
    </div>
  );
}
