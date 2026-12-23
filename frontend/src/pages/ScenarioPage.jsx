import React, { useState } from 'react';
import { api } from '../services/api';

export default function ScenarioPage({
  customers,
  vehicles,
  analytics,
  optimizing,
  onOptimize,
  onRefresh,
  notify,
}) {
  const [scenarioLabel, setScenarioLabel] = useState('What-If Scenario');
  const [useOsrm, setUseOsrm] = useState(true);
  const [newCustomer, setNewCustomer] = useState({
    customer_id: '',
    name: '',
    latitude: '12.9610',
    longitude: '77.6387',
    demand: '25',
  });

  const history = analytics?.history || [];

  const updateDemand = async (customerId, value) => {
    const demand = Math.max(1, Number(value));
    if (!Number.isFinite(demand)) return;
    try {
      await api.updateCustomer(customerId, { demand });
      await onRefresh();
      notify('info', `Updated ${customerId} demand to ${demand} units.`);
    } catch (err) {
      notify('error', err.message);
    }
  };

  const updateCapacity = async (vehicleId, value) => {
    const capacity = Math.max(1, Number(value));
    if (!Number.isFinite(capacity)) return;
    try {
      await api.updateVehicle(vehicleId, { capacity });
      await onRefresh();
      notify('info', `Updated ${vehicleId} capacity to ${capacity} units.`);
    } catch (err) {
      notify('error', err.message);
    }
  };

  const toggleVehicle = async (vehicle) => {
    try {
      await api.updateVehicle(vehicle.vehicle_id, { available: !vehicle.available });
      await onRefresh();
      notify('info', `${vehicle.vehicle_id} ${!vehicle.available ? 'enabled' : 'disabled'}.`);
    } catch (err) {
      notify('error', err.message);
    }
  };

  const toggleOwnership = async (vehicle) => {
    const nextType = vehicle.ownership_type === 'spot' ? 'leased' : 'spot';
    try {
      await api.updateVehicle(vehicle.vehicle_id, { ownership_type: nextType });
      await onRefresh();
      notify('info', `${vehicle.vehicle_id} switched to ${nextType} fleet.`);
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleQuickAddCustomer = async (e) => {
    e.preventDefault();
    try {
      await api.createCustomer({
        customer_id: newCustomer.customer_id.trim(),
        name: newCustomer.name.trim(),
        latitude: Number(newCustomer.latitude),
        longitude: Number(newCustomer.longitude),
        demand: Number(newCustomer.demand),
      });
      setNewCustomer({
        customer_id: '',
        name: '',
        latitude: '12.9610',
        longitude: '77.6387',
        demand: '25',
      });
      await onRefresh();
      notify('success', 'New customer added to scenario.');
    } catch (err) {
      notify('error', err.message);
    }
  };

  const totalDemand = customers.reduce((s, c) => s + Number(c.demand || 0), 0);
  const totalCapacity = vehicles
    .filter((v) => v.available)
    .reduce((s, v) => s + Number(v.capacity || 0), 0);
  const capacityRatio = totalCapacity > 0 ? Math.round((totalDemand / totalCapacity) * 100) : 999;

  return (
    <div className="space-y-6 animate-fade-slide">
      <div className="atlas-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#102327]">Scenario Testing Sandbox</h2>
          <p className="text-sm text-[#516669] mt-0.5">
            Adjust demands, vehicle capacities, disable vehicles, or add urgent stops and re-optimize.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="text-right">
            <p className="text-[11px] font-bold text-[#516669] uppercase">Demand / Active Cap</p>
            <p
              className={`text-sm font-extrabold tabular-nums ${
                totalDemand > totalCapacity ? 'text-[#be123c]' : 'text-[#0f766e]'
              }`}
            >
              {totalDemand} / {totalCapacity} ({capacityRatio}%)
            </p>
          </div>
          <input
            value={scenarioLabel}
            onChange={(e) => setScenarioLabel(e.target.value)}
            placeholder="Scenario name"
            className="atlas-input px-3 py-2 rounded-xl text-sm w-44"
          />
          <label className="flex items-center gap-1.5 text-xs font-bold text-[#2d4448]">
            <input
              type="checkbox"
              checked={useOsrm}
              onChange={(e) => setUseOsrm(e.target.checked)}
              className="accent-[#0f766e]"
            />
            OSRM
          </label>
          <button
            onClick={() =>
              onOptimize({
                time_limit_seconds: 5,
                use_osrm: useOsrm,
                label: scenarioLabel.trim() || 'Scenario Run',
              })
            }
            disabled={optimizing}
            className="atlas-cta px-5 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50"
          >
            {optimizing ? 'Re-Optimizing…' : 'Re-Optimize & Compare'}
          </button>
        </div>
      </div>

      {/* Add urgent customer */}
      <form onSubmit={handleQuickAddCustomer} className="atlas-card rounded-2xl p-4">
        <h3 className="text-sm font-extrabold text-[#102327] mb-3">Quick-Add Urgent Customer</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <input
            required
            placeholder="ID (e.g. C19)"
            value={newCustomer.customer_id}
            onChange={(e) => setNewCustomer({ ...newCustomer, customer_id: e.target.value })}
            className="atlas-input px-3 py-2 rounded-xl text-sm"
          />
          <input
            required
            placeholder="Name (e.g. Express Order)"
            value={newCustomer.name}
            onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
            className="atlas-input px-3 py-2 rounded-xl text-sm"
          />
          <input
            required
            type="number"
            step="any"
            placeholder="Latitude"
            value={newCustomer.latitude}
            onChange={(e) => setNewCustomer({ ...newCustomer, latitude: e.target.value })}
            className="atlas-input px-3 py-2 rounded-xl text-sm"
          />
          <input
            required
            type="number"
            step="any"
            placeholder="Longitude"
            value={newCustomer.longitude}
            onChange={(e) => setNewCustomer({ ...newCustomer, longitude: e.target.value })}
            className="atlas-input px-3 py-2 rounded-xl text-sm"
          />
          <input
            required
            type="number"
            min="1"
            placeholder="Demand"
            value={newCustomer.demand}
            onChange={(e) => setNewCustomer({ ...newCustomer, demand: e.target.value })}
            className="atlas-input px-3 py-2 rounded-xl text-sm"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl text-sm font-bold text-white bg-[#ea580c] hover:bg-[#c2410c] transition-colors"
          >
            + Add Stop
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Vehicles tuner */}
        <div className="atlas-card rounded-2xl p-5">
          <h3 className="text-base font-extrabold text-[#102327] mb-3">Fleet Availability & Capacity</h3>
          <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
            {vehicles.map((v) => (
              <div
                key={v.vehicle_id}
                className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition-colors ${
                  v.available
                    ? 'bg-white border-[#d7e4e1] hover:border-[#5eead4]'
                    : 'bg-[#f6f4ef] border-[#e2e0d8] opacity-75'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-sm text-[#102327]">
                      {v.vehicle_id}{' '}
                      <span className="text-xs font-medium text-[#516669]">({v.depot_id})</span>
                    </p>
                    <button
                      onClick={() => toggleOwnership(v)}
                      title="Click to toggle Leased / Spot"
                      className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border ${
                        v.ownership_type === 'spot'
                          ? 'bg-[#ffedd5] text-[#c2410c] border-[#fdba8c]'
                          : 'bg-[#ccfbf1] text-[#0f766e] border-[#5eead4]'
                      }`}
                    >
                      {v.ownership_type || 'leased'}
                    </button>
                  </div>
                  <p className="text-[11px] text-[#516669]">
                    ₹{v.cost_per_km}/km · ₹{Number(v.fixed_cost || 0).toFixed(0)} fixed
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-[#516669]">Cap:</span>
                    <input
                      type="number"
                      min="1"
                      defaultValue={v.capacity}
                      key={`${v.vehicle_id}-${v.capacity}`}
                      onBlur={(e) => {
                        if (Number(e.target.value) !== v.capacity) {
                          updateCapacity(v.vehicle_id, e.target.value);
                        }
                      }}
                      className="atlas-input w-16 px-2 py-1 rounded-lg text-right tabular-nums font-bold"
                    />
                  </div>
                  <button
                    onClick={() => toggleVehicle(v)}
                    className={`text-xs font-bold px-3 py-1 rounded-full border ${
                      v.available
                        ? 'bg-[#ecfdf5] text-[#047857] border-[#6ee7b7]'
                        : 'bg-[#fff1f2] text-[#be123c] border-[#fda4af]'
                    }`}
                  >
                    {v.available ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Customers demand tuner */}
        <div className="atlas-card rounded-2xl p-5">
          <h3 className="text-base font-extrabold text-[#102327] mb-3">Adjust Customer Demand</h3>
          <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
            {customers.map((c) => (
              <div
                key={c.customer_id}
                className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-[#e5ecea] hover:bg-[#f0fdfa] transition-colors"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-[#102327] truncate">
                    <span className="font-extrabold">{c.customer_id}</span> · {c.name}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 text-xs">
                  <span className="text-[#516669]">Demand:</span>
                  <input
                    type="number"
                    min="1"
                    defaultValue={c.demand}
                    key={`${c.customer_id}-${c.demand}`}
                    onBlur={(e) => {
                      if (Number(e.target.value) !== c.demand) {
                        updateDemand(c.customer_id, e.target.value);
                      }
                    }}
                    className="atlas-input w-16 px-2 py-1 rounded-lg text-right tabular-nums font-bold text-[#5b21b6]"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Scenario Run Comparison */}
      <div className="atlas-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#e5ecea] bg-[#faf8f4]/70">
          <h3 className="text-base font-extrabold text-[#102327]">Scenario Comparison History</h3>
          <p className="text-xs text-[#516669]">
            Compare distance, cost, savings, and utilization across all executed scenarios.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="atlas-table-head text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4 font-bold">Scenario</th>
                <th className="py-3 px-4 font-bold">Status</th>
                <th className="py-3 px-4 font-bold text-right">Distance (km)</th>
                <th className="py-3 px-4 font-bold text-right">Saved (%)</th>
                <th className="py-3 px-4 font-bold text-right">Est. Cost</th>
                <th className="py-3 px-4 font-bold text-right">Avg Util</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5ecea]">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#72878a]">
                    Run your first scenario above to start comparing results.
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
                    <td className="py-3 px-4 text-right tabular-nums font-extrabold text-[#0f766e]">
                      {h.optimized_distance_km != null ? h.optimized_distance_km.toFixed(2) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-bold text-[#047857]">
                      {h.distance_saved_pct != null ? `${h.distance_saved_pct.toFixed(1)}%` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#2d4448] font-medium">
                      {h.optimized_cost != null ? `₹${h.optimized_cost.toFixed(2)}` : '—'}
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
