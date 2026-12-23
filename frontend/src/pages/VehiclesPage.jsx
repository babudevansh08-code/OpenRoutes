import React, { useState } from 'react';
import { api } from '../services/api';

const EMPTY = {
  vehicle_id: '',
  capacity: '',
  depot_id: '',
  cost_per_km: '',
  fixed_cost: '0',
  ownership_type: 'leased',
  available: true,
};

export default function VehiclesPage({ vehicles, depots, onRefresh, notify }) {
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const availCap = vehicles
    .filter((v) => v.available)
    .reduce((sum, v) => sum + Number(v.capacity || 0), 0);
  const leasedCap = vehicles
    .filter((v) => v.available && (v.ownership_type || 'leased') === 'leased')
    .reduce((sum, v) => sum + Number(v.capacity || 0), 0);
  const spotCap = vehicles
    .filter((v) => v.available && v.ownership_type === 'spot')
    .reduce((sum, v) => sum + Number(v.capacity || 0), 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        vehicle_id: form.vehicle_id.trim(),
        capacity: Number(form.capacity),
        depot_id: form.depot_id || depots[0]?.depot_id || '',
        cost_per_km: Number(form.cost_per_km),
        fixed_cost: Number(form.fixed_cost || 0),
        ownership_type: form.ownership_type || 'leased',
        available: !!form.available,
      };
      if (editingId) {
        await api.updateVehicle(editingId, {
          capacity: payload.capacity,
          depot_id: payload.depot_id,
          cost_per_km: payload.cost_per_km,
          fixed_cost: payload.fixed_cost,
          ownership_type: payload.ownership_type,
          available: payload.available,
        });
        notify('success', `Updated vehicle ${editingId}.`);
      } else {
        await api.createVehicle(payload);
        notify('success', `Added vehicle ${payload.vehicle_id}.`);
      }
      setForm(EMPTY);
      setEditingId(null);
      await onRefresh();
    } catch (err) {
      notify('error', err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleAvailability = async (v) => {
    try {
      await api.updateVehicle(v.vehicle_id, { available: !v.available });
      notify('info', `${v.vehicle_id} marked as ${!v.available ? 'available' : 'unavailable'}.`);
      await onRefresh();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const startEdit = (v) => {
    setEditingId(v.vehicle_id);
    setForm({
      vehicle_id: v.vehicle_id,
      capacity: String(v.capacity),
      depot_id: v.depot_id,
      cost_per_km: String(v.cost_per_km),
      fixed_cost: String(v.fixed_cost ?? 0),
      ownership_type: v.ownership_type || 'leased',
      available: !!v.available,
    });
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteVehicle(id);
      notify('success', `Deleted vehicle ${id}.`);
      await onRefresh();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await api.uploadCsv('vehicles', file);
      notify('success', res.message || 'Vehicles CSV uploaded.');
      await onRefresh();
    } catch (err) {
      notify('error', err.message);
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#102327]">Fleet Management</h2>
          <p className="text-sm text-[#516669]">
            {vehicles.filter((v) => v.available).length} of {vehicles.length} vehicles available ·
            Active capacity: <strong className="text-[#102327]">{availCap} units</strong>{' '}
            (<span className="text-[#0f766e] font-bold">{leasedCap} leased</span> +{' '}
            <span className="text-[#ea580c] font-bold">{spotCap} spot</span>)
          </p>
        </div>
        <label className="cursor-pointer px-4 py-2 rounded-xl text-sm font-bold text-[#0f766e] bg-[#edfaf8] hover:bg-[#ccfbf1] border border-[#5eead4] transition-colors">
          Upload Vehicles CSV
          <input type="file" accept=".csv" onChange={handleUpload} className="hidden" />
        </label>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="atlas-card rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-extrabold text-[#102327]">
            {editingId ? `Edit Vehicle (${editingId})` : 'Add New Vehicle'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY);
              }}
              className="text-xs font-bold text-[#516669] hover:text-[#102327]"
            >
              Cancel Edit
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8 gap-3 items-center">
          <input
            required
            disabled={!!editingId}
            placeholder="ID (e.g. V7)"
            value={form.vehicle_id}
            onChange={(e) => setForm({ ...form, vehicle_id: e.target.value })}
            className="atlas-input px-3.5 py-2.5 rounded-xl text-sm disabled:bg-[#f1f5f3]"
          />
          <input
            required
            type="number"
            min="1"
            placeholder="Capacity (units)"
            value={form.capacity}
            onChange={(e) => setForm({ ...form, capacity: e.target.value })}
            className="atlas-input px-3.5 py-2.5 rounded-xl text-sm"
          />
          <select
            required
            value={form.depot_id || depots[0]?.depot_id || ''}
            onChange={(e) => setForm({ ...form, depot_id: e.target.value })}
            className="atlas-input px-3.5 py-2.5 rounded-xl text-sm"
          >
            {depots.length === 0 && <option value="">No depots</option>}
            {depots.map((d) => (
              <option key={d.depot_id} value={d.depot_id}>
                {d.depot_id} — {d.name}
              </option>
            ))}
          </select>
          <select
            value={form.ownership_type}
            onChange={(e) => setForm({ ...form, ownership_type: e.target.value })}
            className="atlas-input px-3.5 py-2.5 rounded-xl text-sm"
          >
            <option value="leased">Leased Fleet</option>
            <option value="spot">Spot (On-Demand)</option>
          </select>
          <input
            required
            type="number"
            step="0.1"
            min="0"
            placeholder="Cost / km (₹)"
            value={form.cost_per_km}
            onChange={(e) => setForm({ ...form, cost_per_km: e.target.value })}
            className="atlas-input px-3.5 py-2.5 rounded-xl text-sm"
          />
          <input
            type="number"
            step="1"
            min="0"
            placeholder="Fixed Cost (₹)"
            value={form.fixed_cost}
            onChange={(e) => setForm({ ...form, fixed_cost: e.target.value })}
            className="atlas-input px-3.5 py-2.5 rounded-xl text-sm"
          />
          <label className="flex items-center gap-2 text-sm font-semibold text-[#102327] px-2">
            <input
              type="checkbox"
              checked={form.available}
              onChange={(e) => setForm({ ...form, available: e.target.checked })}
              className="w-4 h-4 rounded accent-[#0f766e]"
            />
            Available
          </label>
          <button
            type="submit"
            disabled={saving || depots.length === 0}
            className="atlas-cta px-4 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50"
          >
            {editingId ? 'Save' : 'Add'}
          </button>
        </div>
        <p className="text-[11px] text-[#72878a] mt-2.5">
          CSV columns: <code>vehicle_id, capacity, depot_id, cost_per_km, available</code> (optional:{' '}
          <code>fixed_cost, ownership_type</code>)
        </p>
      </form>

      {/* Table */}
      <div className="atlas-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="atlas-table-head text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4 font-bold">Vehicle ID</th>
                <th className="py-3 px-4 font-bold">Fleet Type</th>
                <th className="py-3 px-4 font-bold">Starting Depot</th>
                <th className="py-3 px-4 font-bold text-right">Capacity</th>
                <th className="py-3 px-4 font-bold text-right">Cost / km</th>
                <th className="py-3 px-4 font-bold text-right">Fixed Cost</th>
                <th className="py-3 px-4 font-bold text-center">Availability</th>
                <th className="py-3 px-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5ecea]">
              {vehicles.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#72878a] text-sm">
                    No vehicles configured yet. Add one above or load demo data.
                  </td>
                </tr>
              ) : (
                vehicles.map((v) => (
                  <tr key={v.vehicle_id} className="atlas-table-row transition-colors">
                    <td className="py-3 px-4 font-extrabold text-[#102327]">{v.vehicle_id}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${
                          v.ownership_type === 'spot'
                            ? 'bg-[#ffedd5] text-[#c2410c] border-[#fdba8c]'
                            : 'bg-[#ccfbf1] text-[#0f766e] border-[#5eead4]'
                        }`}
                      >
                        {v.ownership_type || 'leased'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[#2d4448] font-semibold">{v.depot_id}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-bold text-[#102327]">
                      {v.capacity} units
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#516669]">
                      ₹{Number(v.cost_per_km).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#516669]">
                      ₹{Number(v.fixed_cost || 0).toFixed(0)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => toggleAvailability(v)}
                        className={`text-xs font-bold px-3 py-1 rounded-full border transition-colors ${
                          v.available
                            ? 'bg-[#ecfdf5] text-[#047857] border-[#6ee7b7] hover:bg-[#d1fae5]'
                            : 'bg-[#f1f5f3] text-[#516669] border-[#d7e4e1] hover:bg-[#e5ecea]'
                        }`}
                      >
                        {v.available ? 'Available' : 'Disabled'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                      <button
                        onClick={() => startEdit(v)}
                        className="text-xs font-bold text-[#0f766e] hover:text-[#ea580c] hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(v.vehicle_id)}
                        className="text-xs font-bold text-[#be123c] hover:underline"
                      >
                        Delete
                      </button>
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
