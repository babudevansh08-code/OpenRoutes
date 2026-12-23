import React, { useState } from 'react';
import { api } from '../services/api';
import MetricCard from '../components/MetricCard';

function DemandTrendLineChart({ data = [] }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  if (!data || data.length === 0) {
    return (
      <div className="h-52 flex items-center justify-center text-xs text-[#72878a]">
        Click <strong>Predict Demand</strong> to generate the 21-day demand trend graph.
      </div>
    );
  }

  const width = 620;
  const height = 228;
  const pad = { top: 20, right: 20, bottom: 42, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allVals = data.flatMap((d) =>
    [d.total_demand, d.predicted_demand].filter((v) => v != null && Number.isFinite(Number(v)))
  );
  const rawMin = Math.min(...allVals, 0);
  const rawMax = Math.max(...allVals, 10);
  const minVal = Math.max(0, Math.floor(rawMin * 0.85));
  const maxVal = Math.ceil(rawMax * 1.1);
  const range = Math.max(1, maxVal - minVal);

  const xPos = (i) => pad.left + (data.length <= 1 ? plotW / 2 : (i / (data.length - 1)) * plotW);
  const yPos = (v) => pad.top + plotH - ((v - minVal) / range) * plotH;

  const actualPoints = data
    .map((d, i) => (d.total_demand != null ? { x: xPos(i), y: yPos(d.total_demand), val: d.total_demand, d, i } : null))
    .filter(Boolean);
  const predPoints = data
    .map((d, i) => (d.predicted_demand != null ? { x: xPos(i), y: yPos(d.predicted_demand), val: d.predicted_demand, d, i } : null))
    .filter(Boolean);

  const actualPath = actualPoints.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const predPath = predPoints.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    val: Math.round(minVal + range * t),
    y: pad.top + plotH * (1 - t),
  }));

  const formatShortDate = (iso) => {
    const parts = String(iso).split('-');
    if (parts.length !== 3) return iso;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[Number(parts[1]) - 1] || parts[1]} ${Number(parts[2])}`;
  };

  const hovered = hoverIdx != null ? data[hoverIdx] : null;
  const hoverX = hoverIdx != null ? xPos(hoverIdx) : 0;

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible" role="img" aria-label="21-Day Total Demand Trend">
        {/* Horizontal gridlines & Y-axis labels */}
        {yTicks.map((tk) => (
          <g key={tk.val}>
            <line x1={pad.left} y1={tk.y} x2={width - pad.right} y2={tk.y} stroke="#e5ecea" strokeDasharray="3 3" />
            <text x={pad.left - 8} y={tk.y + 4} textAnchor="end" fontSize="10" fill="#516669" fontWeight="600">
              {tk.val}
            </text>
          </g>
        ))}

        {/* Axes */}
        <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + plotH} stroke="#cbd5e1" />
        <line x1={pad.left} y1={pad.top + plotH} x2={width - pad.right} y2={pad.top + plotH} stroke="#cbd5e1" />

        {/* Vertical guide on hover */}
        {hoverIdx != null && (
          <line x1={hoverX} y1={pad.top} x2={hoverX} y2={pad.top + plotH} stroke="#94a3b8" strokeDasharray="3 3" />
        )}

        {/* Actual Demand line */}
        {actualPoints.length > 1 && (
          <path d={actualPath} fill="none" stroke="#0d9488" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        )}
        {/* Predicted Demand line */}
        {predPoints.length > 1 && (
          <path d={predPath} fill="none" stroke="#5b21b6" strokeWidth="2.5" strokeDasharray="6 4" strokeLinejoin="round" strokeLinecap="round" />
        )}

        {/* Actual points */}
        {actualPoints.map((p) => (
          <circle
            key={`a-${p.i}`}
            cx={p.x}
            cy={p.y}
            r={hoverIdx === p.i ? 5 : 3.2}
            fill="#0d9488"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        ))}
        {/* Predicted points */}
        {predPoints.map((p) => (
          <circle
            key={`p-${p.i}`}
            cx={p.x}
            cy={p.y}
            r={hoverIdx === p.i || p.d.is_forecast_day ? 5 : 3}
            fill={p.d.is_forecast_day ? '#ff6b4a' : '#5b21b6'}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        ))}

        {/* X-axis date labels (sampled cleanly) */}
        {data.map((d, i) => {
          const step = Math.max(1, Math.ceil(data.length / 7));
          const show = i === 0 || i === data.length - 1 || i % step === 0;
          if (!show) return null;
          return (
            <text
              key={`x-${d.date}`}
              x={xPos(i)}
              y={pad.top + plotH + 18}
              textAnchor="middle"
              fontSize="10"
              fill={d.is_forecast_day ? '#c2410c' : '#516669'}
              fontWeight={d.is_forecast_day ? '800' : '600'}
            >
              {formatShortDate(d.date)}
            </text>
          );
        })}

        {/* Axis titles */}
        <text x={14} y={pad.top + plotH / 2} transform={`rotate(-90 14 ${pad.top + plotH / 2})`} textAnchor="middle" fontSize="10" fill="#72878a" fontWeight="700">
          Demand (units)
        </text>
        <text x={pad.left + plotW / 2} y={height - 4} textAnchor="middle" fontSize="10" fill="#72878a" fontWeight="700">
          Date
        </text>

        {/* Invisible hover hitboxes */}
        {data.map((d, i) => {
          const bw = data.length > 1 ? plotW / (data.length - 1) : plotW;
          return (
            <rect
              key={`h-${d.date}`}
              x={Math.max(pad.left, xPos(i) - bw / 2)}
              y={pad.top}
              width={bw}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
            />
          );
        })}
      </svg>

      {hovered && (
        <div
          className="absolute top-2 pointer-events-none bg-[#102327] text-white text-[11px] rounded-xl px-3 py-2 shadow-lg z-10 min-w-[150px]"
          style={{
            left: hoverIdx > data.length * 0.62 ? 'auto' : `calc(${(hoverX / width) * 100}% + 10px)`,
            right: hoverIdx > data.length * 0.62 ? `calc(${100 - (hoverX / width) * 100}% + 10px)` : 'auto',
          }}
        >
          <p className="font-extrabold text-[#fef08a] mb-1">
            {hovered.date} {hovered.is_forecast_day ? '(Forecast)' : ''}
          </p>
          {hovered.total_demand != null && (
            <p className="flex justify-between gap-3">
              <span className="text-[#5eead4]">Actual Demand:</span>
              <strong className="tabular-nums">{hovered.total_demand} u</strong>
            </p>
          )}
          {hovered.predicted_demand != null && (
            <p className="flex justify-between gap-3">
              <span className="text-[#c4b5fd]">Predicted Demand:</span>
              <strong className="tabular-nums">{hovered.predicted_demand} u</strong>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default function ForecastPage({ depots, customers, vehicles = [], onRefresh, onOptimize, notify }) {
  const [daysHistory, setDaysHistory] = useState(90);
  const [horizonDays, setHorizonDays] = useState(1);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const leasedCap = vehicles
    .filter((v) => v.available && (v.ownership_type || 'leased') === 'leased')
    .reduce((s, v) => s + Number(v.capacity || 0), 0);
  const totalCap = vehicles
    .filter((v) => v.available)
    .reduce((s, v) => s + Number(v.capacity || 0), 0);
  const totalPredicted = (result?.predictions || []).reduce(
    (s, p) => s + Number(p.predicted_demand || 0),
    0
  );

  const handleForecast = async (applyToCustomers = false) => {
    setLoading(true);
    try {
      const res = await api.runForecast({
        days_history: Number(daysHistory),
        horizon_days: Number(horizonDays),
        apply_to_customers: applyToCustomers,
      });
      setResult(res);
      if (!res.available) {
        notify('warning', res.message);
      } else if (applyToCustomers) {
        await onRefresh();
        notify('success', 'Applied LightGBM predicted demands to customers. Re-optimizing…');
        await onOptimize({
          time_limit_seconds: 5,
          use_osrm: true,
          label: `LightGBM Forecast (+${horizonDays}d)`,
        });
      } else {
        notify('success', res.message);
      }
    } catch (err) {
      notify('error', err.message);
    } finally {
      setLoading(false);
    }
  };

  const maxImp = Math.max(...(result?.feature_importance || []).map((f) => f.importance), 1);
  const maxHist = Math.max(...(result?.history_preview || []).map((h) => h.total_demand), 1);

  return (
    <div className="space-y-6 animate-fade-slide">
      {/* Royal Plum-Indigo -> Teal AI Hero Banner */}
      <div className="atlas-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 relative overflow-hidden">
        <span
          className="absolute inset-x-0 top-0 h-1.5"
          style={{ background: 'linear-gradient(90deg, #5b21b6 0%, #6d28d9 45%, #0d9488 100%)' }}
          aria-hidden="true"
        />
        <div className="pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-extrabold text-[#102327]">AI Demand Forecasting</h2>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#f4f2ff] text-[#5b21b6] border border-[#c4b5fd]">
              LightGBM · Optional Module
            </span>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#fffbeb] text-[#92400e] border border-[#fcd34d]">
              SYNTHETIC HISTORICAL DATA
            </span>
          </div>
          <p className="text-sm text-[#516669] mt-1">
            Predict customer order demand using lag, rolling average, calendar, holiday, and depot-level features, then feed predictions into OR-Tools.
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="atlas-card rounded-2xl p-5 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
        <div>
          <label className="block text-xs font-bold text-[#2d4448] mb-1.5">
            Synthetic History Window: <strong className="text-[#5b21b6]">{daysHistory} days</strong>
          </label>
          <input
            type="range"
            min={30}
            max={180}
            step={15}
            value={daysHistory}
            onChange={(e) => setDaysHistory(Number(e.target.value))}
            className="w-full accent-[#5b21b6]"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-[#2d4448] mb-1.5">Forecast Horizon</label>
          <select
            value={horizonDays}
            onChange={(e) => setHorizonDays(Number(e.target.value))}
            className="atlas-input w-full px-3.5 py-2.5 rounded-xl text-sm"
          >
            <option value={1}>Tomorrow (+1 day)</option>
            <option value={3}>+3 Days</option>
            <option value={7}>Next Week (+7 days)</option>
          </select>
        </div>
        <button
          onClick={() => handleForecast(false)}
          disabled={loading || depots.length === 0 || customers.length === 0}
          className="px-4 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50 transition-all hover:opacity-95"
          style={{
            background: 'linear-gradient(135deg, #5b21b6 0%, #6d28d9 100%)',
            boxShadow: '0 6px 16px rgba(91, 33, 182, 0.25)',
          }}
        >
          {loading ? 'Training LightGBM…' : 'Predict Demand'}
        </button>
        <button
          onClick={() => handleForecast(true)}
          disabled={loading || depots.length === 0 || customers.length === 0}
          className="px-4 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50 transition-all hover:opacity-95"
          style={{
            background: 'linear-gradient(135deg, #5b21b6 0%, #0d9488 100%)',
            boxShadow: '0 6px 16px rgba(13, 148, 136, 0.22)',
          }}
        >
          Apply & Re-Optimize
        </button>
      </div>

      {result && !result.available && (
        <div className="rounded-2xl border border-[#fcd34d] bg-[#fffbeb] p-4 text-[#92400e] text-sm">
          {result.message}
        </div>
      )}

      {result?.metrics && (
        <>
          <div className="atlas-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <div>
              <p className="font-extrabold text-[#102327]">Predicted Fleet Capacity Check</p>
              <p className="text-xs text-[#516669]">
                Total predicted demand: <strong className="text-[#102327]">{totalPredicted} units</strong>{' '}
                vs. Leased capacity: <strong className="text-[#0f766e]">{leasedCap} units</strong>{' '}
                / Total available fleet: <strong className="text-[#102327]">{totalCap} units</strong>
              </p>
            </div>
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full border ${
                totalPredicted > totalCap
                  ? 'bg-[#fff1f2] text-[#be123c] border-[#fda4af]'
                  : totalPredicted > leasedCap
                  ? 'bg-[#fff4ed] text-[#c2410c] border-[#fdba8c]'
                  : 'bg-[#ecfdf5] text-[#047857] border-[#6ee7b7]'
              }`}
            >
              {totalPredicted > totalCap
                ? `Short by ${totalPredicted - totalCap} units`
                : totalPredicted > leasedCap
                ? `Spot vehicles needed (+${totalPredicted - leasedCap} units)`
                : 'Covered by leased fleet'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <MetricCard
              title="Total Predicted Demand"
              value={`${totalPredicted} units`}
              subtitle={`Across ${result.predictions.length} customers`}
              tone="iris"
            />
            <MetricCard
              title="Error Percentage (%)"
              value={`${result.metrics.mape_pct.toFixed(1)}%`}
              subtitle="LightGBM validation error %"
              tone="seafoam"
            />
            <MetricCard
              title="Target Date"
              value={result.target_date}
              subtitle={`${result.metrics.train_rows} train rows (synthetic)`}
              tone="butter"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Feature Importance */}
            <div className="atlas-card rounded-2xl p-5">
              <h3 className="text-base font-extrabold text-[#102327] mb-3">Feature Importance</h3>
              <div className="space-y-2.5">
                {result.feature_importance.map((f) => (
                  <div key={f.feature} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <code className="text-[#102327] font-semibold">{f.feature}</code>
                      <span className="tabular-nums font-extrabold text-[#5b21b6]">{f.importance}</span>
                    </div>
                    <div className="w-full h-2.5 bg-[#f1f5f3] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{
                          width: `${(f.importance / maxImp) * 100}%`,
                          background: 'linear-gradient(90deg, #5b21b6 0%, #0d9488 100%)',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Interactive 21-Day Total Demand Trend Line Graph */}
            <div className="atlas-card rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <h3 className="text-base font-extrabold text-[#102327]">
                  21-Day Total Demand Trend
                </h3>
                <div className="flex items-center gap-3 text-[11px] font-bold">
                  <span className="inline-flex items-center gap-1.5 text-[#0f766e]">
                    <span className="w-4 h-0.5 bg-[#0d9488] rounded-full inline-block" /> Actual Demand
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#5b21b6]">
                    <span className="w-4 h-0.5 border-t-2 border-dashed border-[#5b21b6] inline-block" /> Predicted Demand
                  </span>
                </div>
              </div>
              <p className="text-xs text-[#516669] mb-3">
                90-day synthetic dataset with weekly & holiday patterns compared against LightGBM predictions.
              </p>
              <DemandTrendLineChart data={result.history_preview} />
            </div>
          </div>

          {/* Predictions Table */}
          <div className="atlas-card rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#e5ecea] bg-[#faf8f4]/70">
              <h3 className="text-base font-extrabold text-[#102327]">Predicted Customer Demand</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="atlas-table-head text-[11px] uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4 font-bold">Customer</th>
                    <th className="py-3 px-4 font-bold">Nearest Depot</th>
                    <th className="py-3 px-4 font-bold text-right">Current</th>
                    <th className="py-3 px-4 font-bold text-right">Lag 1d</th>
                    <th className="py-3 px-4 font-bold text-right">7d Rolling</th>
                    <th className="py-3 px-4 font-bold text-right">Predicted</th>
                    <th className="py-3 px-4 font-bold text-right">Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5ecea]">
                  {result.predictions.map((p) => (
                    <tr key={p.customer_id} className="atlas-table-row transition-colors">
                      <td className="py-2.5 px-4">
                        <span className="font-extrabold text-[#102327]">{p.customer_id}</span>{' '}
                        <span className="text-[#516669]">{p.customer_name}</span>
                      </td>
                      <td className="py-2.5 px-4 text-xs font-bold text-[#516669]">{p.depot_id}</td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-[#2d4448]">{p.current_demand}</td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-[#516669]">{p.lag_1}</td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-[#516669]">{p.rolling_mean_7}</td>
                      <td className="py-2.5 px-4 text-right tabular-nums font-extrabold text-[#5b21b6]">
                        {p.predicted_demand}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <span
                          className={`text-xs font-bold px-2.5 py-0.5 rounded-full whitespace-nowrap ${
                            p.delta > 0
                              ? 'bg-[#fff4ed] text-[#c2410c]'
                              : p.delta < 0
                              ? 'bg-[#ecfdf5] text-[#047857]'
                              : 'bg-[#f1f5f3] text-[#516669]'
                          }`}
                        >
                          {p.delta_label ||
                            (p.delta > 0
                              ? 'Demand Increased'
                              : p.delta < 0
                              ? 'Demand Decreased'
                              : 'No Change')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
