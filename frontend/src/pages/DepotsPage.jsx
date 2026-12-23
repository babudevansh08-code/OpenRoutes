import React, { useState } from 'react';
import { api } from '../services/api';

const EMPTY = { depot_id: '', name: '', latitude: '', longitude: '' };

export default function DepotsPage({ depots, onRefresh, notify }) {
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        depot_id: form.depot_id.trim(),
        name: form.name.trim(),
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
      };
      if (editingId) {
        await api.updateDepot(editingId, {
          name: payload.name,
          latitude: payload.latitude,
          longitude: payload.longitude,
        });
        notify('success', `Updated depot ${editingId}.`);
      } else {
        await api.createDepot(payload);
        notify('success', `Added depot ${payload.depot_id}.`);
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

  const startEdit = (d) => {
    setEditingId(d.depot_id);
    setForm({
      depot_id: d.depot_id,
      name: d.name,
      latitude: String(d.latitude),
      longitude: String(d.longitude),
    });
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteDepot(id);
      notify('success', `Deleted depot ${id}.`);
      await onRefresh();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await api.uploadCsv('depots', file);
      notify('success', res.message || 'Depots CSV uploaded.');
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
          <h2 className="text-xl font-extrabold text-[#102327]">Distribution Depots</h2>
          <p className="text-sm text-[#516669]">
            Manage warehouse hubs where vehicle routes start and end.
          </p>
        </div>
        <label className="cursor-pointer px-4 py-2 rounded-xl text-sm font-bold text-[#0f766e] bg-[#edfaf8] hover:bg-[#ccfbf1] border border-[#5eead4] transition-colors">
          Upload Depots CSV
          <input type="file" accept=".csv" onChange={handleUpload} className="hidden" />
        </label>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="atlas-card rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-extrabold text-[#102327]">
            {editingId ? `Edit Depot (${editingId})` : 'Add New Depot'}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            required
            disabled={!!editingId}
            placeholder="Depot ID (e.g. D4)"
            value={form.depot_id}
            onChange={(e) => setForm({ ...form, depot_id: e.target.value })}
            className="atlas-input px-3.5 py-2.5 rounded-xl text-sm disabled:bg-[#f1f5f3]"
          />
          <input
            required
            placeholder="Depot Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="atlas-input px-3.5 py-2.5 rounded-xl text-sm"
          />
          <input
            required
            type="number"
            step="any"
            placeholder="Latitude (-90 to 90)"
            value={form.latitude}
            onChange={(e) => setForm({ ...form, latitude: e.target.value })}
            className="atlas-input px-3.5 py-2.5 rounded-xl text-sm"
          />
          <input
            required
            type="number"
            step="any"
            placeholder="Longitude (-180 to 180)"
            value={form.longitude}
            onChange={(e) => setForm({ ...form, longitude: e.target.value })}
            className="atlas-input px-3.5 py-2.5 rounded-xl text-sm"
          />
          <button
            type="submit"
            disabled={saving}
            className="atlas-cta px-4 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50"
          >
            {editingId ? 'Save Changes' : 'Add Depot'}
          </button>
        </div>
        <p className="text-[11px] text-[#72878a] mt-2.5">
          CSV columns: <code>depot_id, name, latitude, longitude</code>
        </p>
      </form>

      {/* Table */}
      <div className="atlas-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="atlas-table-head text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4 font-bold">Depot ID</th>
                <th className="py-3 px-4 font-bold">Name</th>
                <th className="py-3 px-4 font-bold text-right">Latitude</th>
                <th className="py-3 px-4 font-bold text-right">Longitude</th>
                <th className="py-3 px-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5ecea]">
              {depots.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#72878a] text-sm">
                    No depots configured yet. Add one above or load demo data.
                  </td>
                </tr>
              ) : (
                depots.map((d) => (
                  <tr key={d.depot_id} className="atlas-table-row transition-colors">
                    <td className="py-3 px-4">
                      <span className="inline-block px-2.5 py-0.5 rounded-md bg-[#0b2a2c] text-[#fcd34d] font-extrabold text-xs">
                        {d.depot_id}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#102327]">{d.name}</td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#516669]">
                      {Number(d.latitude).toFixed(4)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#516669]">
                      {Number(d.longitude).toFixed(4)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                      <button
                        onClick={() => startEdit(d)}
                        className="text-xs font-bold text-[#0f766e] hover:text-[#ea580c] hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(d.depot_id)}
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
