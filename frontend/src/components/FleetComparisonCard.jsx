import React from 'react';

export default function FleetComparisonCard({ fleetComparison }) {
  if (!fleetComparison) {
    return (
      <div className="atlas-card rounded-2xl p-5 flex flex-col justify-center items-center text-center min-h-[180px]">
        <p className="text-sm font-bold text-[#102327]">Leased vs. Spot Vehicle Cost Comparison</p>
        <p className="text-xs text-[#516669] mt-1 max-w-sm">
          Run OR-Tools optimization to compare fixed dispatch, variable distance cost, and capacity utilization between leased and spot vehicles.
        </p>
      </div>
    );
  }

  const { leased, spot, total_variable_cost, total_fixed_cost, total_cost } = fleetComparison;
  const maxCost = Math.max(leased?.total_cost || 0, spot?.total_cost || 0, 1);

  return (
    <div className="atlas-card rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-extrabold text-[#102327]">Leased vs. Spot Vehicle Cost Comparison</h3>
          <p className="text-xs text-[#516669] mt-0.5">
            OR-Tools optimizes fixed dispatch/lease fees + distance cost across both fleet tiers
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-full bg-[#ccfbf1] text-[#0f766e] border border-[#5eead4] font-bold tabular-nums">
            Variable: ₹{Number(total_variable_cost || 0).toFixed(2)}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#ffedd5] text-[#c2410c] border border-[#fdba8c] font-bold tabular-nums">
            Fixed: ₹{Number(total_fixed_cost || 0).toFixed(2)}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#0b2a2c] text-white font-extrabold tabular-nums">
            Total: ₹{Number(total_cost || 0).toFixed(2)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          {
            data: leased,
            label: 'Leased Fleet',
            barGradient: 'linear-gradient(90deg, #0F766E 0%, #14B8A6 100%)',
            cardStyle: { backgroundColor: '#edfaf8', borderColor: '#5eead4' },
            badgeStyle: { backgroundColor: '#ccfbf1', color: '#0f766e' },
            stripe: '#0f766e',
            barTrack: '#d1fae5',
          },
          {
            data: spot,
            label: 'Spot (On-Demand) Fleet',
            barGradient: 'linear-gradient(90deg, #EA580C 0%, #F59E0B 100%)',
            cardStyle: { backgroundColor: '#fff4ed', borderColor: '#fdba8c' },
            badgeStyle: { backgroundColor: '#ffedd5', color: '#c2410c' },
            stripe: '#ea580c',
            barTrack: '#fed7aa',
          },
        ].map(({ data, label, barGradient, cardStyle, badgeStyle, stripe, barTrack }) => (
          <div
            key={label}
            className="relative overflow-hidden rounded-xl border p-4"
            style={cardStyle}
          >
            <span
              className="absolute inset-x-0 top-0 h-1"
              style={{ backgroundColor: stripe }}
              aria-hidden="true"
            />
            <div className="flex items-center justify-between gap-2 mb-3 pt-0.5">
              <span className="text-sm font-extrabold text-[#102327]">{label}</span>
              <span
                className="text-[11px] font-bold px-2.5 py-0.5 rounded-full tabular-nums"
                style={badgeStyle}
              >
                {data.cost_share_pct.toFixed(1)}% of total cost
              </span>
            </div>

            <div
              className="w-full h-3 rounded-full overflow-hidden mb-3.5"
              style={{ backgroundColor: barTrack }}
            >
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${(data.total_cost / maxCost) * 100}%`,
                  background: barGradient,
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-y-2.5 gap-x-3 text-xs">
              <div>
                <p className="text-[#516669]">Vehicles Used</p>
                <p className="font-bold text-[#102327] tabular-nums">
                  {data.vehicles_used} / {data.vehicles_available}
                </p>
              </div>
              <div>
                <p className="text-[#516669]">Total Cost</p>
                <p className="font-extrabold text-[#102327] tabular-nums">
                  ₹{data.total_cost.toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-[#516669]">Variable (Distance)</p>
                <p className="font-semibold text-[#2d4448] tabular-nums">
                  ₹{data.variable_cost.toFixed(2)} ({data.total_distance_km.toFixed(1)} km)
                </p>
              </div>
              <div>
                <p className="text-[#516669]">Fixed Dispatch / Hire</p>
                <p className="font-semibold text-[#2d4448] tabular-nums">
                  ₹{data.fixed_cost.toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-[#516669]">Load / Capacity</p>
                <p className="font-semibold text-[#2d4448] tabular-nums">
                  {data.total_demand} / {data.total_capacity} units
                </p>
              </div>
              <div>
                <p className="text-[#516669]">Avg Active Util.</p>
                <p className="font-semibold text-[#2d4448] tabular-nums">
                  {data.avg_utilization_pct.toFixed(1)}%
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
