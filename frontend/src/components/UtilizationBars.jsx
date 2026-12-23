import React from 'react';
import { getAtlasRouteColor } from '../utils/routeColors';

export default function UtilizationBars({ routes = [] }) {
  if (!routes || routes.length === 0) {
    return (
      <div className="atlas-card rounded-2xl p-5 flex flex-col justify-center items-center text-center h-full min-h-[260px]">
        <p className="text-sm font-bold text-[#102327]">Vehicle Capacity Utilization</p>
        <p className="text-xs text-[#516669] mt-1 max-w-xs">
          Optimize routes to inspect assigned demand, remaining capacity, and utilization per vehicle.
        </p>
      </div>
    );
  }

  return (
    <div className="atlas-card rounded-2xl p-5 h-full flex flex-col">
      <div className="flex items-start justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-extrabold text-[#102327]">Vehicle Utilization</h3>
          <p className="text-xs text-[#516669] mt-0.5">
            (Assigned Demand / Vehicle Capacity) × 100
          </p>
        </div>
        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#f1f5f3] text-[#102327] border border-[#d7e4e1]">
          {routes.length} vehicles
        </span>
      </div>

      <div className="space-y-3.5 flex-1">
        {routes.map((r, idx) => {
          const pct = Math.min(100, Math.max(0, Number(r.utilization_pct || 0)));
          const barColor = getAtlasRouteColor(idx);
          const isSpot = r.ownership_type === 'spot';
          return (
            <div key={r.vehicle_id} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 font-bold text-[#102327]">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: barColor }}
                  />
                  <span>{r.vehicle_id}</span>
                  <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-[#f1f5f3] text-[#516669]">
                    {r.depot_id}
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
                <div className="tabular-nums font-extrabold text-[#102327]">
                  {pct.toFixed(1)}%
                </div>
              </div>
              <div className="w-full h-3 bg-[#f1f5f3] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: barColor,
                  }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-[#516669] tabular-nums">
                <span>
                  Load: <strong className="text-[#102327]">{r.assigned_demand}</strong> / {r.capacity} units
                </span>
                <span>Remaining: {r.remaining_capacity} units</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
