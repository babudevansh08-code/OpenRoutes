import React from 'react';
import MetricCard from '../components/MetricCard';
import RouteMap from '../components/RouteMap';
import ComparisonChart from '../components/ComparisonChart';
import UtilizationBars from '../components/UtilizationBars';
import RouteTable from '../components/RouteTable';
import FleetComparisonCard from '../components/FleetComparisonCard';

export default function DashboardPage({
  depots,
  customers,
  vehicles,
  routeResult,
  analytics,
  optimizing,
  optimizingStage = '',
  onLoadDemo,
  onOptimize,
  onExport,
}) {
  const ov = analytics?.overview || {};
  const availableCount = vehicles.filter((v) => v.available).length;
  const status = routeResult?.status || 'NOT_RUN';

  const statusStyle = {
    OPTIMAL: 'bg-[#ecfdf5] text-[#047857] border-[#6ee7b7]',
    FEASIBLE: 'bg-[#edfaf8] text-[#0f766e] border-[#5eead4]',
    INFEASIBLE: 'bg-[#fff1f2] text-[#be123c] border-[#fda4af]',
    TIMEOUT: 'bg-[#fffbeb] text-[#b45309] border-[#fcd34d]',
    INVALID_INPUT: 'bg-[#fff1f2] text-[#be123c] border-[#fda4af]',
    NOT_RUN: 'bg-[#f1f5f3] text-[#516669] border-[#d7e4e1]',
  }[status] || 'bg-[#f1f5f3] text-[#516669] border-[#d7e4e1]';

  return (
    <div className="space-y-6 animate-fade-slide">
      {/* Action banner */}
      <div className="atlas-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 relative overflow-hidden">
        <span
          className="absolute left-0 top-0 bottom-0 w-1.5"
          style={{ background: 'linear-gradient(180deg, #0f766e 0%, #ff6b4a 100%)' }}
          aria-hidden="true"
        />
        <div className="pl-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-extrabold text-[#102327]">Logistics Operations Dashboard</h2>
            <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${statusStyle}`}>
              {status === 'NOT_RUN' ? 'READY' : status}
            </span>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#f4f2ff] text-[#5b21b6] border border-[#c4b5fd]">
              Real OR-Tools Solver · Sample Demo Dataset
            </span>
          </div>
          <p className="text-sm text-[#516669] mt-1">
            {routeResult?.message ||
              'Load the sample Bengaluru dataset or upload your CSV files to optimize multi-depot routes.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={onLoadDemo}
            className="px-4 py-2.5 rounded-xl text-sm font-bold text-[#102327] bg-[#f1f5f3] hover:bg-[#ffedd5] hover:text-[#c2410c] border border-[#d7e4e1] hover:border-[#fdba8c] transition-colors"
          >
            Load Demo Data
          </button>

          <button
            onClick={() => onOptimize({ time_limit_seconds: 5, use_osrm: true, label: 'Dashboard Optimization' })}
            disabled={optimizing || depots.length === 0 || customers.length === 0}
            className="atlas-cta px-5 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50 flex items-center gap-2"
          >
            {optimizing && (
              <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            )}
            {optimizing ? `${optimizingStage || 'Optimizing'}…` : 'Optimize Routes'}
          </button>

          {routeResult?.feasible && (
            <button
              onClick={() => onExport('routes')}
              className="px-4 py-2.5 rounded-xl text-sm font-bold text-[#0f766e] bg-[#edfaf8] hover:bg-[#ccfbf1] border border-[#5eead4] transition-colors"
            >
              Export CSV
            </button>
          )}
        </div>
      </div>

      {/* Infeasibility / Validation Alert */}
      {routeResult && !routeResult.feasible && routeResult.errors?.length > 0 && (
        <div className="rounded-2xl border border-[#fda4af] bg-[#fff1f2] p-4 text-[#9f1239]">
          <p className="text-sm font-bold">Optimization Issue ({routeResult.status})</p>
          <ul className="list-disc list-inside text-xs mt-1.5 space-y-1">
            {routeResult.errors.map((err, idx) => (
              <li key={idx}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* 7 Atlas Editorial Logistics KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3.5">
        <MetricCard
          title="Total Depots"
          value={depots.length}
          subtitle="Active hubs"
          tone="apricot"
        />
        <MetricCard
          title="Total Customers"
          value={customers.length}
          subtitle={`${customers.reduce((s, c) => s + Number(c.demand || 0), 0)} total units`}
          tone="iris"
        />
        <MetricCard
          title="Available Vehicles"
          value={`${availableCount}/${vehicles.length}`}
          subtitle={`${vehicles.filter((v) => v.available).reduce((s, v) => s + Number(v.capacity || 0), 0)} cap units`}
          tone="sky"
        />
        <MetricCard
          title="Optimized Distance"
          value={
            ov.optimized_distance_km != null ? `${ov.optimized_distance_km.toFixed(1)} km` : '—'
          }
          subtitle={
            ov.baseline_distance_km != null
              ? `vs ${ov.baseline_distance_km.toFixed(1)} km baseline`
              : 'Not optimized yet'
          }
          tone="seafoam"
        />
        <MetricCard
          title="Distance Saved"
          value={ov.distance_saved_km != null ? `${ov.distance_saved_km.toFixed(1)} km` : '—'}
          badge={
            ov.distance_saved_pct != null ? `${ov.distance_saved_pct.toFixed(1)}%` : undefined
          }
          subtitle="Actual OR-Tools gain"
          tone="mint"
        />
        <MetricCard
          title="Est. Cost Savings"
          value={ov.cost_saved != null ? `₹${ov.cost_saved.toFixed(0)}` : '—'}
          badge={ov.cost_saved_pct != null ? `${ov.cost_saved_pct.toFixed(1)}%` : undefined}
          subtitle={
            ov.optimized_cost != null ? `New cost: ₹${ov.optimized_cost.toFixed(0)}` : 'Pending run'
          }
          tone="butter"
        />
        <MetricCard
          title="Avg Utilization"
          value={ov.avg_utilization_pct != null ? `${ov.avg_utilization_pct.toFixed(1)}%` : '—'}
          subtitle="Per available vehicle"
          tone="rose"
        />
      </div>

      {/* Large Interactive Map */}
      <RouteMap
        depots={depots}
        customers={customers}
        customerAllocations={analytics?.customer_allocations || []}
        routeResult={routeResult}
        heightClass="h-[460px]"
      />

      {/* Comparison & Utilization Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ComparisonChart comparison={routeResult?.comparison} />
        <UtilizationBars routes={routeResult?.routes || []} />
      </div>

      {/* Leased vs. Spot Fleet Cost Breakdown */}
      <FleetComparisonCard fleetComparison={routeResult?.fleet_comparison} />

      {/* Route Table */}
      <RouteTable routes={routeResult?.routes || []} />
    </div>
  );
}
