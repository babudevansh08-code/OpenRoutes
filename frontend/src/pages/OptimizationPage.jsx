import React, { useState } from 'react';
import RouteMap from '../components/RouteMap';
import RouteTable from '../components/RouteTable';

export default function OptimizationPage({
  depots,
  customers,
  vehicles,
  routeResult,
  optimizing,
  onOptimize,
  onExport,
}) {
  const [timeLimit, setTimeLimit] = useState(5);
  const [useOsrm, setUseOsrm] = useState(true);
  const [label, setLabel] = useState('Baseline OR-Tools Run');

  const handleRun = async (e) => {
    e.preventDefault();
    await onOptimize({
      time_limit_seconds: Number(timeLimit),
      use_osrm: useOsrm,
      label: label.trim() || 'Optimization Run',
    });
  };

  return (
    <div className="space-y-6 animate-fade-slide">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#102327]">Route Optimization Engine</h2>
          <p className="text-sm text-[#516669]">
            Configure Google OR-Tools MD-CVRP solver parameters, inspect allocations, and export CSVs.
          </p>
        </div>
        {routeResult?.feasible && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onExport('routes')}
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-[#0f766e] bg-[#edfaf8] hover:bg-[#ccfbf1] border border-[#5eead4]"
            >
              Export Routes CSV
            </button>
            <button
              onClick={() => onExport('assignments')}
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-[#c2410c] bg-[#fff4ed] hover:bg-[#ffedd5] border border-[#fdba8c]"
            >
              Export Assignments CSV
            </button>
            <button
              onClick={() => onExport('summary')}
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-[#102327] bg-[#f1f5f3] hover:bg-[#e5ecea] border border-[#d7e4e1]"
            >
              Export Summary CSV
            </button>
          </div>
        )}
      </div>

      {/* Solver controls */}
      <form
        onSubmit={handleRun}
        className="atlas-card rounded-2xl p-5 grid grid-cols-1 md:grid-cols-4 gap-4 items-end"
      >
        <div>
          <label className="block text-xs font-bold text-[#2d4448] mb-1.5">Run Label</label>
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            className="atlas-input w-full px-3.5 py-2.5 rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-[#2d4448] mb-1.5">
            Solver Time Limit: <span className="text-[#0f766e]">{timeLimit}s</span>
          </label>
          <input
            type="range"
            min={1}
            max={30}
            value={timeLimit}
            onChange={(e) => setTimeLimit(Number(e.target.value))}
            className="w-full accent-[#0f766e]"
          />
        </div>
        <label className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-[#d5e0de] bg-[#f6f4ef]/70 cursor-pointer">
          <input
            type="checkbox"
            checked={useOsrm}
            onChange={(e) => setUseOsrm(e.target.checked)}
            className="w-4 h-4 accent-[#0f766e]"
          />
          <div>
            <p className="text-xs font-bold text-[#102327]">Use OSRM Road Network</p>
            <p className="text-[11px] text-[#516669]">Auto-fallback to Haversine if offline</p>
          </div>
        </label>
        <button
          type="submit"
          disabled={optimizing || depots.length === 0 || customers.length === 0 || vehicles.length === 0}
          className="atlas-cta px-5 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {optimizing && (
            <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
          )}
          {optimizing ? 'Solving MD-CVRP…' : 'Run OR-Tools Solver'}
        </button>
      </form>

      {/* Errors */}
      {routeResult && !routeResult.feasible && routeResult.errors?.length > 0 && (
        <div className="rounded-2xl border border-[#fda4af] bg-[#fff1f2] p-4 text-[#9f1239]">
          <p className="text-sm font-bold">Solver Status: {routeResult.status}</p>
          <ul className="list-disc list-inside text-xs mt-1.5 space-y-1">
            {routeResult.errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Map */}
      <RouteMap depots={depots} customers={customers} routeResult={routeResult} heightClass="h-[420px]" />

      {/* Route Table */}
      <RouteTable routes={routeResult?.routes || []} />

      {/* Customer-to-Depot Allocation Table */}
      {routeResult?.allocations?.length > 0 && (
        <div className="atlas-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#e5ecea] bg-[#faf8f4]/70">
            <h3 className="text-base font-extrabold text-[#102327]">Customer-to-Depot Allocation</h3>
            <p className="text-xs text-[#516669]">
              Every customer is guaranteed to be assigned to exactly one depot and vehicle.
            </p>
          </div>
          <div className="overflow-x-auto max-h-[380px]">
            <table className="w-full text-sm text-left">
              <thead className="atlas-table-head text-[11px] uppercase tracking-wider sticky top-0">
                <tr>
                  <th className="py-2.5 px-4 font-bold">Customer</th>
                  <th className="py-2.5 px-4 font-bold text-right">Demand</th>
                  <th className="py-2.5 px-4 font-bold">Assigned Depot</th>
                  <th className="py-2.5 px-4 font-bold">Vehicle</th>
                  <th className="py-2.5 px-4 font-bold text-right">Stop Order</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5ecea]">
                {routeResult.allocations.map((a) => (
                  <tr key={a.customer_id} className="atlas-table-row transition-colors">
                    <td className="py-2.5 px-4">
                      <span className="font-extrabold text-[#102327]">{a.customer_id}</span>{' '}
                      <span className="text-[#516669]">{a.customer_name}</span>
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums text-[#2d4448] font-medium">
                      {a.demand} units
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#0b2a2c]/8 text-[#102327]">
                        {a.depot_id} · {a.depot_name}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-bold text-[#0f766e]">{a.vehicle_id}</td>
                    <td className="py-2.5 px-4 text-right tabular-nums font-extrabold text-[#102327]">
                      #{a.stop_order}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
