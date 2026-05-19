export interface Filters {
  workCenter: string;
  process: string;
  batchNo: string;
  productModel: string;
  readyDateFrom: string;
  readyDateTo: string;
  keyword: string;
}

import { WORK_CENTER_OPTIONS } from "./DataGrid";

const WORK_CENTERS = ["全部", ...WORK_CENTER_OPTIONS];
const PROCESSES = ["全部", "SMT-B", "SMT-T", "AI", "MI", "老化", "测试"];

export default function Toolbar({ filters, onFilterChange, onSearch, onClear, pagination, onPageChange }: {
  filters: Filters;
  onFilterChange: (f: Filters) => void;
  onSearch: () => void;
  onClear: () => void;
  pagination: { page: number; pageSize: number; total: number };
  onPageChange: (page: number, pageSize: number) => void;
}) {
  const selectCls = "h-6 px-1.5 text-[11px] border border-gray-200 rounded bg-white text-gray-700 outline-none focus:border-blue-400 cursor-pointer";
  const inputCls = "h-6 px-1.5 text-[11px] border border-gray-200 rounded bg-white text-gray-700 outline-none focus:border-blue-400";
  const btnGhost = "h-6 px-2 text-[11px] text-gray-600 border border-gray-200 rounded hover:bg-gray-50 flex items-center gap-1";
  const hasFilter = filters.workCenter || filters.process || filters.batchNo || filters.productModel || filters.readyDateFrom || filters.readyDateTo || filters.keyword;

  return (
    <div className="h-9 flex items-center justify-between px-4 bg-white border-b border-gray-200 shrink-0">
      <div className="flex items-center gap-1.5">
        {/* Smart search */}
        <div className="relative">
          <input
            id="aps-global-search"
            type="text"
            placeholder="搜索工单、产品..."
            title="搜索 (/)"
            className={`${inputCls} w-32 pl-6`}
            value={filters.keyword}
            onChange={e => onFilterChange({ ...filters, keyword: e.target.value })}
            onKeyDown={e => { if (e.key === "Enter") onSearch(); }}
          />
          <svg className="absolute left-1.5 top-1.5 w-3 h-3 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>

        {/* Action buttons (moved here) */}
        <button className={btnGhost} title="导出">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
          导出
        </button>
        <button className={btnGhost} title="刷新">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
          刷新
        </button>
        <button className={btnGhost} title="保存">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg>
          保存
        </button>
        <button className={btnGhost + " !text-red-600 !border-red-200 hover:!bg-red-50"} title="删除排程选区 (Delete / Backspace)">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
          删除
        </button>
        <button onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true }))} className={btnGhost} title="撤销 (Ctrl/Cmd+Z)">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a4 4 0 014 4v2M3 10l4-4M3 10l4 4" /></svg>
          撤销
        </button>
        <button onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "y", ctrlKey: true }))} className={btnGhost} title="重做 (Ctrl/Cmd+Y 或 Ctrl/Cmd+Shift+Z)">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M21 10H11a4 4 0 00-4 4v2M21 10l-4-4M21 10l-4 4" /></svg>
          重做
        </button>
        <button className="h-6 px-2 text-[11px] bg-blue-600 text-white rounded hover:bg-blue-700 font-medium flex items-center gap-1" title="发布">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          发布
        </button>

        <span className="w-px h-4 bg-gray-200 mx-0.5" />

        {/* Filters */}
        <select className={selectCls} value={filters.workCenter} onChange={e => onFilterChange({ ...filters, workCenter: e.target.value })}>
          {WORK_CENTERS.map(v => <option key={v} value={v === "全部" ? "" : v}>{v}</option>)}
        </select>
        <select className={selectCls} value={filters.process} onChange={e => onFilterChange({ ...filters, process: e.target.value })}>
          {PROCESSES.map(v => <option key={v} value={v === "全部" ? "" : v}>{v}</option>)}
        </select>
        <input className={`${inputCls} w-20`} placeholder="任务单号" value={filters.batchNo} onChange={e => onFilterChange({ ...filters, batchNo: e.target.value })} />
        <input className={`${inputCls} w-20`} placeholder="产品型号" value={filters.productModel} onChange={e => onFilterChange({ ...filters, productModel: e.target.value })} />
        <input className={`${inputCls} w-[118px]`} type="date" value={filters.readyDateFrom} onChange={e => onFilterChange({ ...filters, readyDateFrom: e.target.value })} title="齐套起始" />
        <span className="text-[10px] text-gray-400">~</span>
        <input className={`${inputCls} w-[118px]`} type="date" value={filters.readyDateTo} onChange={e => onFilterChange({ ...filters, readyDateTo: e.target.value })} title="齐套截止" />

        <button onClick={onSearch} className="h-6 px-2 text-[11px] bg-blue-600 text-white rounded hover:bg-blue-700">搜索</button>
        {hasFilter && <button onClick={onClear} className="h-6 px-2 text-[11px] text-gray-500 border border-gray-200 rounded hover:bg-gray-50">清除</button>}
      </div>

      {/* Pagination */}
      <div className="flex items-center gap-1.5 text-[11px] text-gray-600 shrink-0">
        <select className="h-6 px-1 border border-gray-200 rounded bg-white text-[11px] outline-none" value={pagination.pageSize} onChange={e => onPageChange(1, Number(e.target.value))}>
          <option value={20}>20条/页</option>
          <option value={50}>50条/页</option>
          <option value={100}>100条/页</option>
        </select>
        <span className="text-gray-400">{(pagination.page - 1) * pagination.pageSize + 1}-{Math.min(pagination.page * pagination.pageSize, pagination.total)} / {pagination.total}</span>
        <button disabled={pagination.page <= 1} onClick={() => onPageChange(pagination.page - 1, pagination.pageSize)} className="w-6 h-6 flex items-center justify-center border border-gray-200 rounded disabled:opacity-30 hover:bg-gray-50">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
        </button>
        <input type="number" min={1} max={Math.ceil(pagination.total / pagination.pageSize) || 1} value={pagination.page} onChange={e => { const p = Math.max(1, Math.min(Math.ceil(pagination.total / pagination.pageSize), Number(e.target.value) || 1)); onPageChange(p, pagination.pageSize); }} className="w-8 h-6 text-center border border-gray-200 rounded text-[11px] outline-none focus:border-blue-400" />
        <span className="text-gray-400">/ {Math.ceil(pagination.total / pagination.pageSize) || 1}</span>
        <button disabled={pagination.page >= Math.ceil(pagination.total / pagination.pageSize)} onClick={() => onPageChange(pagination.page + 1, pagination.pageSize)} className="w-6 h-6 flex items-center justify-center border border-gray-200 rounded disabled:opacity-30 hover:bg-gray-50">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>
    </div>
  );
}
