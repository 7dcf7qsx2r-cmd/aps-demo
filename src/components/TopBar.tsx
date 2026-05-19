export default function TopBar({ activeTab, onTabChange, onDrawerOpen }: {
  activeTab: string;
  onTabChange: (t: string) => void;
  onDrawerOpen: () => void;
}) {
  const tabs = [
    { id: "table", label: "表格" },
    { id: "gantt", label: "甘特图" },
    { id: "stats", label: "排产指标统计" },
  ];

  return (
    <header className="h-10 flex items-center justify-between px-4 bg-white border-b border-gray-200 shrink-0">
      {/* Left: tabs */}
      <div className="flex items-center gap-0.5">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => onTabChange(t.id)}
            className={`px-3 py-1.5 text-[12px] font-medium rounded transition-colors ${
              activeTab === t.id ? "bg-blue-600 text-white" : "text-gray-600 hover:bg-gray-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Right */}
      <div className="flex items-center gap-3">
        <span className="text-[10px] px-2 py-0.5 rounded bg-green-50 text-green-700 border border-green-200">系统正常</span>
        <button className="relative w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-500">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
          <span className="absolute top-1 right-1 w-1.5 h-1.5 bg-red-500 rounded-full" />
        </button>
        <button
          onClick={onDrawerOpen}
          className="px-2.5 py-1 text-[11px] border border-blue-200 text-blue-700 bg-blue-50 rounded hover:bg-blue-100 font-medium flex items-center gap-1"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
          AI仿真
        </button>
        <div className="flex items-center gap-2 pl-3 border-l border-gray-200">
          <div className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center text-white text-[10px] font-medium">P</div>
          <span className="text-xs text-gray-600">计划员</span>
        </div>
      </div>
    </header>
  );
}
