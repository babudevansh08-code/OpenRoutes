import React, { useState } from 'react';
import { api } from '../services/api';
import RouteMap from '../components/RouteMap';

const EMPTY = { customer_id: '', name: '', latitude: '', longitude: '', demand: '' };

export default function CustomersPage({
  depots = [],
  customers,
  customerAllocations = [],
  routeResult = null,
  onRefresh,
  notify,
}) {
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const totalDemand = customers.reduce((sum, c) => sum + Number(c.demand || 0), 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        customer_id: form.customer_id.trim(),
        name: form.name.trim(),
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        demand: Number(form.demand),
      };
      if (editingId) {
        await api.updateCustomer(editingId, {
          name: payload.name,
          latitude: payload.latitude,
          longitude: payload.longitude,
          demand: payload.demand,
        });
        notify('success', `Updated customer ${editingId}.`);
      } else {
        await api.createCustomer(payload);
        notify('success', `Added customer ${payload.customer_id}.`);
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

  const startEdit = (c) => {
    setEditingId(c.customer_id);
    setForm({
      customer_id: c.customer_id,
      name: c.name,
      latitude: String(c.latitude),
      longitude: String(c.longitude),
      demand: String(c.demand),
    });
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteCustomer(id);
      notify('success', `Deleted customer ${id}.`);
      await onRefresh();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await api.uploadCsv('customers', file);
      notify('success', res.message || 'Customers CSV uploaded.');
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
          <h2 className="text-xl font-extrabold text-[#102327]">Customer Orders</h2>
          <p className="text-sm text-[#516669]">
            {customers.length} delivery locations · Total demand:{' '}
            <strong className="text-[#5b21b6]">{totalDemand} units</strong>
          </p>
        </div>
        <label className="cursor-pointer px-4 py-2 rounded-xl text-sm font-bold text-[#0f766e] bg-[#edfaf8] hover:bg-[#ccfbf1] border border-[#5eead4] transition-colors">
          Upload Customers CSV
          <input type="file" accept=".csv" onChange={handleUpload} className="hidden" />
        </label>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="atlas-card rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-extrabold text-[#102327]">
            {editingId ? `Edit Customer (${editingId})` : 'Add New Customer'}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <input
            required
            disabled={!!editingId}
            placeholder="ID (e.g. C19)"
            value={form.customer_id}
            onChange={(e) => setForm({ ...form, customer_id: e.target.value })}
            className="atlas-input px-3.5 py-2.5 rounded-xl text-sm disabled:bg-[#f1f5f3]"
          />
          <input
            required
            placeholder="Customer Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="atlas-input px-3.5 py-2.5 rounded-xl text-sm"
          />
          <input
            required
            type="number"
            step="any"
            placeholder="Latitude"
            value={form.latitude}
            onChange={(e) => setForm({ ...form, latitude: e.target.value })}
            className="atlas-input px-3.5 py-2.5 rounded-xl text-sm"
          />
          <input
            required
            type="number"
            step="any"
            placeholder="Longitude"
            value={form.longitude}
            onChange={(e) => setForm({ ...form, longitude: e.target.value })}
            className="atlas-input px-3.5 py-2.5 rounded-xl text-sm"
          />
          <input
            required
            type="number"
            min="1"
            placeholder="Demand (units)"
            value={form.demand}
            onChange={(e) => setForm({ ...form, demand: e.target.value })}
            className="atlas-input px-3.5 py-2.5 rounded-xl text-sm"
          />
          <button
            type="submit"
            disabled={saving}
            className="atlas-cta px-4 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50"
          >
            {editingId ? 'Save' : 'Add'}
          </button>
        </div>
        <p className="text-[11px] text-[#72878a] mt-2.5">
          CSV columns: <code>customer_id, name, latitude, longitude, demand</code>
        </p>
      </form>

      {/* Live Map Preview (updates immediately after add/edit/delete or CSV upload) */}
      <RouteMap
        depots={depots}
        customers={customers}
        customerAllocations={customerAllocations}
        routeResult={routeResult}
        heightClass="h-[340px]"
        title="Live Customer Locations Map"
        subtitle="Every added or uploaded customer appears immediately at its exact latitude & longitude"
      />

      {/* Table */}
      <div className="atlas-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="atlas-table-head text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4 font-bold">Customer ID</th>
                <th className="py-3 px-4 font-bold">Name</th>
                <th className="py-3 px-4 font-bold text-right">Latitude</th>
                <th className="py-3 px-4 font-bold text-right">Longitude</th>
                <th className="py-3 px-4 font-bold text-right">Demand</th>
                <th className="py-3 px-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5ecea]">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#72878a] text-sm">
                    No customers configured yet. Add one above or load demo data.
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.customer_id} className="atlas-table-row transition-colors">
                    <td className="py-3 px-4 font-extrabold text-[#102327]">{c.customer_id}</td>
                    <td className="py-3 px-4 font-medium text-[#2d4448]">{c.name}</td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#516669]">
                      {Number(c.latitude).toFixed(4)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#516669]">
                      {Number(c.longitude).toFixed(4)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#f4f2ff] text-[#5b21b6] border border-[#c4b5fd] font-bold text-xs tabular-nums">
                        {c.demand} units
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                      <button
                        onClick={() => startEdit(c)}
                        className="text-xs font-bold text-[#0f766e] hover:text-[#ea580c] hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(c.customer_id)}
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
