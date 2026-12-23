import React from 'react';
import ComparisonChart from '../components/ComparisonChart';
import UtilizationBars from '../components/UtilizationBars';
import MetricCard from '../components/MetricCard';
import FleetComparisonCard from '../components/FleetComparisonCard';

export default function AnalyticsPage({ analytics, routeResult, onExport }) {
  const ov = analytics?.overview || {};
  const depotBreakdown = analytics?.depot_breakdown || [];
  const history = analytics?.history || [];
  const maxDepotDemand = Math.max(...depotBreakdown.map((d) => d.total_demand || 0), 1);

  return (
    <div className="space-y-6 animate-fade-slide">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#102327]">Analytics & Savings Report</h2>
          <p className="text-sm text-[#516669]">
            Verified metrics comparing baseline routing against Google OR-Tools MD-CVRP.
          </p>
        </div>
        {routeResult?.feasible && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onExport('summary')}
              className="px-4 py-2 rounded-xl text-xs font-bold text-[#102327] bg-white hover:bg-[#f1f5f3] border border-[#d5e0de]"
            >
              Export Summary CSV
            </button>
            <button
              onClick={() => onExport('routes')}
              className="px-4 py-2 rounded-xl text-xs font-bold text-[#0f766e] bg-[#edfaf8] hover:bg-[#ccfbf1] border border-[#5eead4]"
            >
              Export Routes CSV
            </button>
          </div>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Baseline Distance"
          value={ov.baseline_distance_km != null ? `${ov.baseline_distance_km.toFixed(2)} km` : '—'}
          subtitle="Sequential assignment"
          tone="sky"
        />
        <MetricCard
          title="Optimized Distance"
          value={ov.optimized_distance_km != null ? `${ov.optimized_distance_km.toFixed(2)} km` : '—'}
          subtitle={ov.distance_source === 'osrm' ? 'OSRM road network' : 'Haversine fallback'}
          tone="seafoam"
        />
        <MetricCard
          title="Distance Savings"
          value={ov.distance_saved_pct != null ? `${ov.distance_saved_pct.toFixed(2)}%` : '—'}
          subtitle={ov.distance_saved_km != null ? `${ov.distance_saved_km.toFixed(2)} km reduced` : '—'}
          tone="mint"
        />
        <MetricCard
          title="Cost Savings"
          value={ov.cost_saved != null ? `₹${ov.cost_saved.toFixed(2)}` : '—'}
          subtitle={ov.cost_saved_pct != null ? `${ov.cost_saved_pct.toFixed(2)}% lower cost` : '—'}
          tone="butter"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ComparisonChart comparison={routeResult?.comparison} />
        <UtilizationBars routes={routeResult?.routes || []} />
      </div>

      <FleetComparisonCard fleetComparison={analytics?.fleet_comparison || routeResult?.fleet_comparison} />

      {/* Depot Breakdown */}
      <div className="atlas-card rounded-2xl p-5">
        <h3 className="text-base font-extrabold text-[#102327] mb-4">Depot Workload Distribution</h3>
        {depotBreakdown.length === 0 ? (
          <p className="text-sm text-[#72878a]">Run optimization to see depot-level statistics.</p>
        ) : (
          <div className="space-y-4">
            {depotBreakdown.map((d) => (
              <div key={d.depot_id} className="space-y-1.5">
                <div className="flex flex-wrap justify-between gap-2 text-xs">
                  <span className="font-bold text-[#102327]">
                    {d.depot_id} — {d.depot_name}
                  </span>
                  <span className="text-[#516669] tabular-nums">
                    <strong className="text-[#102327]">{d.customers_served}</strong> stops ·{' '}
                    <strong className="text-[#102327]">{d.total_demand}</strong> units ·{' '}
                    <strong className="text-[#102327]">{d.total_distance_km.toFixed(2)} km</strong> ·{' '}
                    <strong className="text-[#0f766e]">₹{d.total_cost.toFixed(2)}</strong>
                  </span>
                </div>
                <div className="w-full h-3.5 bg-[#f1f5f3] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${(d.total_demand / maxDepotDemand) * 100}%`,
                      background: 'linear-gradient(90deg, #0b2a2c 0%, #0f766e 55%, #06b6d4 100%)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Optimization History */}
      <div className="atlas-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#e5ecea] bg-[#faf8f4]/70">
          <h3 className="text-base font-extrabold text-[#102327]">Recent Optimization Runs</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="atlas-table-head text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4 font-bold">Run</th>
                <th className="py-3 px-4 font-bold">Status</th>
                <th className="py-3 px-4 font-bold">Source</th>
                <th className="py-3 px-4 font-bold text-right">Baseline (km)</th>
                <th className="py-3 px-4 font-bold text-right">Optimized (km)</th>
                <th className="py-3 px-4 font-bold text-right">Savings (%)</th>
                <th className="py-3 px-4 font-bold text-right">Cost Saved</th>
                <th className="py-3 px-4 font-bold text-right">Avg Util</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5ecea]">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-[#72878a]">
                    No optimization runs saved yet.
                  </td>
                </tr>
              ) : (
                history.map((h) => (
                  <tr key={h.id} className="atlas-table-row transition-colors">
                    <td className="py-3 px-4 font-bold text-[#102327]">
                      #{h.id} · {h.label}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          h.status === 'OPTIMAL' || h.status === 'FEASIBLE'
                            ? 'bg-[#ecfdf5] text-[#047857]'
                            : 'bg-[#fff1f2] text-[#be123c]'
                        }`}
                      >
                        {h.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#516669]">{h.distance_source}</td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#516669]">
                      {h.baseline_distance_km != null ? h.baseline_distance_km.toFixed(2) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-extrabold text-[#0f766e]">
                      {h.optimized_distance_km != null ? h.optimized_distance_km.toFixed(2) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-bold text-[#047857]">
                      {h.distance_saved_pct != null ? `${h.distance_saved_pct.toFixed(1)}%` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-bold text-[#102327]">
                      {h.cost_saved != null ? `₹${h.cost_saved.toFixed(2)}` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#516669]">
                      {h.avg_utilization_pct != null ? `${h.avg_utilization_pct.toFixed(1)}%` : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
