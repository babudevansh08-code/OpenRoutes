import React, { useState } from 'react';
import Sidebar from './components/Sidebar';
import Toast from './components/Toast';
import { useRouteOpt } from './hooks/useRouteOpt';
import DashboardPage from './pages/DashboardPage';
import DepotsPage from './pages/DepotsPage';
import CustomersPage from './pages/CustomersPage';
import VehiclesPage from './pages/VehiclesPage';
import OptimizationPage from './pages/OptimizationPage';
import AnalyticsPage from './pages/AnalyticsPage';
import ScenarioPage from './pages/ScenarioPage';
import ForecastPage from './pages/ForecastPage';

export default function App() {
  const [activePage, setActivePage] = useState('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);

  const {
    depots,
    customers,
    vehicles,
    routeResult,
    analytics,
    loading,
    optimizing,
    optimizingStage,
    toast,
    notify,
    clearToast,
    refreshAll,
    loadDemoData,
    runOptimization,
    exportCsv,
  } = useRouteOpt();

  const counts = {
    depots: depots.length,
    customers: customers.length,
    vehicles: vehicles.length,
  };

  return (
    <div className="min-h-screen flex atlas-canvas">
      <Sidebar
        activePage={activePage}
        onSelect={setActivePage}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        counts={counts}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Frosted warm white top bar with hairline gradient bottom border */}
        <header className="z-30 atlas-header px-4 lg:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#d5e0de] bg-white text-[#102327] hover:bg-[#edfaf8]"
              aria-label="Open menu"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-[#102327] leading-tight">
                Multi-Depot Vehicle Routing Optimization
              </h1>
              <p className="text-[11px] font-medium text-[#516669] hidden sm:block">
                Powered by Google OR-Tools · OpenStreetMap · OSRM · FastAPI
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="hidden md:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#edfaf8] text-[#0f766e] border border-[#5eead4] font-bold shadow-xs">
              <span className="w-2 h-2 rounded-full bg-[#ff6b4a]" />
              {depots.length} Depots · {customers.length} Stops · {vehicles.filter((v) => v.available).length} Fleet
            </span>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 px-4 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 text-[#516669]">
              <div className="w-10 h-10 border-4 border-[#ccfbf1] border-t-[#0f766e] rounded-full animate-spin mb-3" />
              <p className="text-sm font-semibold text-[#102327]">Connecting to RouteOpt AI backend…</p>
            </div>
          ) : (
            <>
              {activePage === 'dashboard' && (
                <DashboardPage
                  depots={depots}
                  customers={customers}
                  vehicles={vehicles}
                  routeResult={routeResult}
                  analytics={analytics}
                  optimizing={optimizing}
                  optimizingStage={optimizingStage}
                  onLoadDemo={loadDemoData}
                  onOptimize={runOptimization}
                  onExport={exportCsv}
                />
              )}
              {activePage === 'depots' && (
                <DepotsPage
                  depots={depots}
                  depotCapacity={analytics?.depot_capacity_summary || []}
                  onRefresh={refreshAll}
                  notify={notify}
                />
              )}
              {activePage === 'customers' && (
                <CustomersPage
                  depots={depots}
                  customers={customers}
                  customerAllocations={analytics?.customer_allocations || []}
                  routeResult={routeResult}
                  onRefresh={refreshAll}
                  notify={notify}
                />
              )}
              {activePage === 'vehicles' && (
                <VehiclesPage
                  vehicles={vehicles}
                  depots={depots}
                  onRefresh={refreshAll}
                  notify={notify}
                />
              )}
              {activePage === 'optimize' && (
                <OptimizationPage
                  depots={depots}
                  customers={customers}
                  vehicles={vehicles}
                  routeResult={routeResult}
                  optimizing={optimizing}
                  onOptimize={runOptimization}
                  onExport={exportCsv}
                />
              )}
              {activePage === 'analytics' && (
                <AnalyticsPage
                  analytics={analytics}
                  routeResult={routeResult}
                  onExport={exportCsv}
                />
              )}
              {activePage === 'scenarios' && (
                <ScenarioPage
                  customers={customers}
                  vehicles={vehicles}
                  analytics={analytics}
                  optimizing={optimizing}
                  onOptimize={runOptimization}
                  onRefresh={refreshAll}
                  notify={notify}
                />
              )}
              {activePage === 'forecast' && (
                <ForecastPage
                  depots={depots}
                  customers={customers}
                  vehicles={vehicles}
                  onRefresh={refreshAll}
                  onOptimize={runOptimization}
                  notify={notify}
                />
              )}
            </>
          )}
        </main>
      </div>

      <Toast toast={toast} onClose={clearToast} />
    </div>
  );
}
