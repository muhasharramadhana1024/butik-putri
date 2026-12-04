'use client';

import React, { useEffect, useState } from 'react';
import { Trash2, Plus } from 'lucide-react';
import { ApiResponse, apiFetch } from '@/lib/api';
import { Address } from '@/types';

const emptyForm = {
  label: 'Rumah',
  recipientName: '',
  phone: '',
  province: '',
  city: '',
  district: '',
  village: '',
  postalCode: '',
  streetAddress: '',
  deliveryInstructions: '',
  isDefault: false,
};

export default function AddressesPage() {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const res = await apiFetch<ApiResponse<Address[]>>('/customer/addresses');
    setAddresses(res.data);
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/customer/addresses', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setForm(emptyForm);
      setShowForm(false);
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSetDefault = async (id: string) => {
    await apiFetch(`/customer/addresses/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isDefault: true }),
    });
    await load();
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this delivery address?')) return;
    await apiFetch(`/customer/addresses/${id}`, { method: 'DELETE' });
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-serif text-2xl font-semibold text-espresso-900">
          Delivery Addresses
        </h1>
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="btn-primary px-4 py-2 text-xs"
        >
          <Plus className="h-4 w-4" />
          Add Address
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-blush-50 px-4 py-3 text-xs text-blush-600">
          {error}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="card-boutique p-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <input
              placeholder="Label (e.g. Rumah, Kantor)"
              required
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              className="input-boutique"
            />
            <input
              placeholder="Recipient Name"
              required
              value={form.recipientName}
              onChange={(e) => setForm({ ...form, recipientName: e.target.value })}
              className="input-boutique"
            />
            <input
              placeholder="Phone Number"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="input-boutique"
            />
            <input
              placeholder="Province (Provinsi)"
              required
              value={form.province}
              onChange={(e) => setForm({ ...form, province: e.target.value })}
              className="input-boutique"
            />
            <input
              placeholder="City / Regency (Kota / Kabupaten)"
              required
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="input-boutique"
            />
            <input
              placeholder="District (Kecamatan)"
              required
              value={form.district}
              onChange={(e) => setForm({ ...form, district: e.target.value })}
              className="input-boutique"
            />
            <input
              placeholder="Village / Subdistrict (Kelurahan)"
              required
              value={form.village}
              onChange={(e) => setForm({ ...form, village: e.target.value })}
              className="input-boutique"
            />
            <input
              placeholder="Postal Code (Kode Pos)"
              required
              value={form.postalCode}
              onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
              className="input-boutique"
            />
          </div>
          <textarea
            placeholder="Full Street Address"
            required
            rows={2}
            value={form.streetAddress}
            onChange={(e) => setForm({ ...form, streetAddress: e.target.value })}
            className="input-boutique"
          />
          <input
            placeholder="Delivery Instructions (optional)"
            value={form.deliveryInstructions}
            onChange={(e) => setForm({ ...form, deliveryInstructions: e.target.value })}
            className="input-boutique"
          />
          <label className="flex items-center gap-2 text-xs text-espresso-700">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
            />
            Set as default address
          </label>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary text-xs">
              Save Address
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="btn-secondary text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {addresses.map((addr) => (
          <div key={addr.id} className="card-boutique p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-blush-50 px-3 py-0.5 text-xs font-semibold text-blush-600">
                {addr.label}
              </span>
              {addr.isDefault && (
                <span className="text-[11px] font-semibold text-champagne-700">
                  Default
                </span>
              )}
            </div>
            <p className="font-semibold text-sm text-espresso-900">
              {addr.recipientName} • {addr.phone}
            </p>
            <p className="text-xs leading-relaxed text-espresso-500">
              {addr.streetAddress}, {addr.village}, {addr.district}, {addr.city},{' '}
              {addr.province} {addr.postalCode}
            </p>
            <div className="flex items-center justify-between pt-2">
              {!addr.isDefault ? (
                <button
                  type="button"
                  onClick={() => handleSetDefault(addr.id)}
                  className="text-xs font-medium text-blush-500 hover:underline"
                >
                  Set as Default
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => handleDelete(addr.id)}
                className="text-espresso-500 hover:text-blush-600"
                aria-label="Delete address"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
