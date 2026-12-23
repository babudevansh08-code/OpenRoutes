import React from 'react';

export default function ComparisonChart({ comparison }) {
  if (!comparison) {
    return (
      <div className="atlas-card rounded-2xl p-5 flex flex-col justify-center items-center text-center h-full min-h-[260px]">
        <p className="text-sm font-bold text-[#102327]">Before vs. After Optimization</p>
        <p className="text-xs text-[#516669] mt-1 max-w-xs">
          Run OR-Tools optimization to compare baseline sequential routing against optimized routes.
        </p>
      </div>
    );
  }

  const maxDist = Math.max(comparison.baseline_distance_km, comparison.optimized_distance_km, 1);
  const maxCost = Math.max(comparison.baseline_cost, comparison.optimized_cost, 1);

  const distSavedPositive = comparison.distance_saved_km >= 0;
  const costSavedPositive = comparison.cost_saved >= 0;

  return (
    <div className="atlas-card rounded-2xl p-5 h-full flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-[#102327]">Before vs. After Comparison</h3>
            <p className="text-xs text-[#516669] mt-0.5">
              Baseline: {comparison.baseline_algorithm}
            </p>
          </div>
          <span
            className={`text-xs font-bold px-2.5 py-1 rounded-full border tabular-nums ${
              distSavedPositive
                ? 'bg-[#ecfdf5] text-[#047857] border-[#6ee7b7]'
                : 'bg-[#fff1f2] text-[#be123c] border-[#fda4af]'
            }`}
          >
            {distSavedPositive ? '−' : '+'}
            {Math.abs(comparison.distance_saved_pct).toFixed(1)}% distance
          </span>
        </div>

        {/* Distance Chart */}
        <div className="mt-5 space-y-4">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-[#102327] mb-1.5">
              <span>Total Distance (km)</span>
              <span className="text-[#0f766e]">
                Saved: {comparison.distance_saved_km.toFixed(2)} km
              </span>
            </div>
            <div className="space-y-2.5">
              <div>
                <div className="flex justify-between text-[11px] text-[#516669] mb-1">
                  <span>Baseline</span>
                  <span className="font-semibold text-[#102327] tabular-nums">
                    {comparison.baseline_distance_km.toFixed(2)} km
                  </span>
                </div>
                <div className="w-full h-6 bg-[#f1f5f3] rounded-lg overflow-hidden">
                  <div
                    className="h-full rounded-lg transition-all duration-700"
                    style={{
                      width: `${(comparison.baseline_distance_km / maxDist) * 100}%`,
                      backgroundColor: '#94A3B8',
                    }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-[#516669] mb-1">
                  <span>OR-Tools Optimized</span>
                  <span className="font-extrabold text-[#0f766e] tabular-nums">
                    {comparison.optimized_distance_km.toFixed(2)} km
                  </span>
                </div>
                <div className="w-full h-6 bg-[#edfaf8] rounded-lg overflow-hidden">
                  <div
                    className="h-full rounded-lg transition-all duration-700"
                    style={{
                      width: `${(comparison.optimized_distance_km / maxDist) * 100}%`,
                      background: 'linear-gradient(90deg, #0F766E 0%, #06B6D4 100%)',
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Cost Chart */}
          <div className="pt-3 border-t border-[#e5ecea]">
            <div className="flex items-center justify-between text-xs font-bold text-[#102327] mb-1.5">
              <span>Estimated Transport Cost (₹)</span>
              <span className={costSavedPositive ? 'text-[#059669]' : 'text-[#be123c]'}>
                Saved: ₹{comparison.cost_saved.toFixed(2)} ({comparison.cost_saved_pct.toFixed(1)}%)
              </span>
            </div>
            <div className="space-y-2.5">
              <div>
                <div className="flex justify-between text-[11px] text-[#516669] mb-1">
                  <span>Baseline Cost</span>
                  <span className="font-semibold text-[#102327] tabular-nums">
                    ₹{comparison.baseline_cost.toFixed(2)}
                  </span>
                </div>
                <div className="w-full h-6 bg-[#f1f5f3] rounded-lg overflow-hidden">
                  <div
                    className="h-full rounded-lg transition-all duration-700"
                    style={{
                      width: `${(comparison.baseline_cost / maxCost) * 100}%`,
                      backgroundColor: '#94A3B8',
                    }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-[#516669] mb-1">
                  <span>Optimized Cost</span>
                  <span className="font-extrabold text-[#0f766e] tabular-nums">
                    ₹{comparison.optimized_cost.toFixed(2)}
                  </span>
                </div>
                <div className="w-full h-6 bg-[#edfaf8] rounded-lg overflow-hidden">
                  <div
                    className="h-full rounded-lg transition-all duration-700"
                    style={{
                      width: `${(comparison.optimized_cost / maxCost) * 100}%`,
                      background: 'linear-gradient(90deg, #0F766E 0%, #06B6D4 100%)',
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Formula footnote */}
      <p className="text-[11px] text-[#72878a] mt-4 pt-3 border-t border-[#e5ecea]">
        Formula: Distance Savings (%) = ((Baseline − Optimized) / Baseline) × 100. Computed from actual solver outputs.
      </p>
    </div>
  );
}
