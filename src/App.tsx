import { useCallback, useState } from "react";
import Sidebar from "./components/Sidebar";
import TopBar from "./components/TopBar";
import Toolbar, { Filters } from "./components/Toolbar";
import DataGrid, { type SimulationApplyPayload, type SimulationSnapshot } from "./components/DataGrid";
import GanttChart from "./components/GanttChart";
import StatsDashboard from "./components/StatsDashboard";
import AIDrawer from "./components/AIDrawer";

export default function App() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeNav, setActiveNav] = useState("schedule");
  const [activeTab, setActiveTab] = useState("table");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [filters, setFilters] = useState<Filters>({ workCenter: "", process: "", batchNo: "", productModel: "", readyDateFrom: "", readyDateTo: "", keyword: "" });
  const [pagination, setPagination] = useState({ page: 1, pageSize: 50, total: 24 });
  const [simulationSnapshot, setSimulationSnapshot] = useState<SimulationSnapshot | null>(null);
  const [simulationApply, setSimulationApply] = useState<SimulationApplyPayload | null>(null);

  const handleClear = () => setFilters({ workCenter: "", process: "", batchNo: "", productModel: "", readyDateFrom: "", readyDateTo: "", keyword: "" });
  const handlePageChange = (page: number, pageSize: number) => setPagination(p => ({ ...p, page, pageSize }));
  const handleSimulationSnapshot = useCallback((snapshot: SimulationSnapshot) => {
    setSimulationSnapshot(snapshot);
  }, []);

  return (
    <div className="h-screen flex overflow-hidden">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
        activeView={activeNav}
        onNavigate={setActiveNav}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar activeTab={activeTab} onTabChange={setActiveTab} onDrawerOpen={() => setDrawerOpen(true)} />
        {activeTab !== "stats" && (
          <Toolbar filters={filters} onFilterChange={setFilters} onSearch={() => {}} onClear={handleClear} pagination={pagination} onPageChange={handlePageChange} />
        )}

        <div className="flex-1 flex min-h-0">
          {activeTab === "table" && (
            <DataGrid
              filters={filters}
              onSimulationSnapshot={handleSimulationSnapshot}
              simulationApply={simulationApply}
              onSimulationApplied={() => setSimulationApply(null)}
            />
          )}
          {activeTab === "gantt" && <GanttChart snapshot={simulationSnapshot} onSelectOrder={() => {}} />}
          {activeTab === "stats" && <StatsDashboard snapshot={simulationSnapshot} />}
        </div>
      </div>

      <AIDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        snapshot={simulationSnapshot}
        onApplyCandidate={setSimulationApply}
      />
    </div>
  );
}
