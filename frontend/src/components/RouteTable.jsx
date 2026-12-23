import React from 'react';
import { getAtlasRouteColor } from '../utils/routeColors';

export default function RouteTable({ routes = [] }) {
  if (!routes || routes.length === 0) {
    return (
      <div className="atlas-card rounded-2xl p-8 text-center">
        <p className="text-sm font-bold text-[#102327]">No optimized routes yet</p>
        <p className="text-xs text-[#516669] mt-1">
          Click <strong>Load Demo Data</strong> and then <strong>Optimize Routes</strong> to generate vehicle assignments.
        </p>
      </div>
    );
  }

  return (
    <div className="atlas-card rounded-2xl overflow-hidden">
      <div className="px-5 py-4 border-b border-[#e5ecea] flex flex-wrap items-center justify-between gap-2 bg-[#faf8f4]/70">
        <div>
          <h3 className="text-base font-extrabold text-[#102327]">Optimized Route Details</h3>
          <p className="text-xs text-[#516669]">
            Depot start/end sequences, distances, load capacities, and estimated costs
          </p>
        </div>
        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#edfaf8] text-[#0f766e] border border-[#5eead4]">
          {routes.filter((r) => r.stop_count > 0).length} active routes
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="atlas-table-head text-[11px] uppercase tracking-wider">
              <th className="py-3 px-4 font-bold">Vehicle</th>
              <th className="py-3 px-4 font-bold">Starting Depot</th>
              <th className="py-3 px-4 font-bold">Customer Sequence</th>
              <th className="py-3 px-4 font-bold text-right">Distance</th>
              <th className="py-3 px-4 font-bold text-right">Demand / Cap</th>
              <th className="py-3 px-4 font-bold text-right">Utilization</th>
              <th className="py-3 px-4 font-bold text-right">Est. Cost</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e5ecea]">
            {routes.map((r, idx) => {
              const color = getAtlasRouteColor(idx);
              const isSpot = r.ownership_type === 'spot';
              return (
                <tr key={r.vehicle_id} className="atlas-table-row transition-colors">
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-2 font-extrabold text-[#102327]">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: color }}
                        />
                        {r.vehicle_id}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                          isSpot
                            ? 'bg-[#ffedd5] text-[#c2410c]'
                            : 'bg-[#ccfbf1] text-[#0f766e]'
                        }`}
                      >
                        {r.ownership_type || 'leased'}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="font-semibold text-[#102327]">{r.depot_name}</div>
                    <div className="text-[11px] text-[#72878a]">{r.depot_id}</div>
                  </td>
                  <td className="py-3.5 px-4 min-w-[240px]">
                    {r.customer_sequence.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1 text-xs">
                        <span className="px-2 py-0.5 rounded bg-[#0b2a2c] text-[#fcd34d] font-extrabold">
                          {r.depot_id}
                        </span>
                        {r.customer_sequence.map((cid) => (
                          <React.Fragment key={cid}>
                            <span className="text-[#8ca3a0]">→</span>
                            <span className="px-2 py-0.5 rounded bg-[#edfaf8] text-[#0f766e] border border-[#99f6e4] font-bold">
                              {cid}
                            </span>
                          </React.Fragment>
                        ))}
                        <span className="text-[#8ca3a0]">→</span>
                        <span className="px-2 py-0.5 rounded bg-[#0b2a2c] text-[#fcd34d] font-extrabold">
                          {r.depot_id}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs italic text-[#72878a]">Idle — no stops assigned</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right tabular-nums font-bold text-[#102327] whitespace-nowrap">
                    {r.distance_km.toFixed(2)} km
                  </td>
                  <td className="py-3.5 px-4 text-right tabular-nums text-[#516669] whitespace-nowrap">
                    <span className="font-bold text-[#102327]">{r.assigned_demand}</span> / {r.capacity}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <span
                      className={`inline-block text-xs font-bold px-2.5 py-0.5 rounded-full tabular-nums ${
                        r.utilization_pct >= 85
                          ? 'bg-[#ecfdf5] text-[#047857]'
                          : r.utilization_pct >= 50
                          ? 'bg-[#eff6ff] text-[#1d4ed8]'
                          : 'bg-[#f1f5f3] text-[#516669]'
                      }`}
                    >
                      {r.utilization_pct.toFixed(1)}%
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                    <div className="font-extrabold text-[#102327]">₹{r.estimated_cost.toFixed(2)}</div>
                    {(r.fixed_cost > 0 || r.variable_cost != null) && r.stop_count > 0 && (
                      <div className="text-[10px] text-[#72878a]">
                        ₹{Number(r.variable_cost ?? r.estimated_cost).toFixed(0)} dist + ₹
                        {Number(r.fixed_cost || 0).toFixed(0)} fixed
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
