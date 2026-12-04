'use client';

import React, { useEffect, useState } from 'react';
import { ApiResponse, apiFetch } from '@/lib/api';
import { formatDate, formatIDR } from '@/lib/format';

interface Voucher {
  id: string;
  code: string;
  description: string | null;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: string | number;
  minPurchase: string | number;
  usedCount: number;
  usageLimit: number | null;
  endDate: string;
  isActive: boolean;
}

export default function AdminVouchersPage() {
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'PERCENTAGE' | 'FIXED'>('PERCENTAGE');
  const [discountValue, setDiscountValue] = useState('10');
  const [minPurchase, setMinPurchase] = useState('250000');
  const [endDate, setEndDate] = useState(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const res = await apiFetch<ApiResponse<Voucher[]>>('/vouchers/admin/all');
    setVouchers(res.data);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/vouchers', {
        method: 'POST',
        body: JSON.stringify({
          code,
          discountType,
          discountValue: Number(discountValue),
          minPurchase: Number(minPurchase),
          startDate: new Date().toISOString(),
          endDate: new Date(endDate).toISOString(),
          isActive: true,
        }),
      });
      setCode('');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const toggleActive = async (v: Voucher) => {
    await apiFetch(`/vouchers/${v.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !v.isActive }),
    });
    await load();
  };

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl font-semibold text-espresso-900">
        Voucher Management
      </h1>

      {error && (
        <div className="rounded-xl bg-blush-50 px-4 py-3 text-xs text-blush-600">
          {error}
        </div>
      )}

      <form onSubmit={handleCreate} className="card-boutique p-6 space-y-4">
        <div className="grid gap-3 sm:grid-cols-5">
          <input
            required
            placeholder="Code (e.g. RAYA15)"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="input-boutique uppercase"
          />
          <select
            value={discountType}
            onChange={(e) =>
              setDiscountType(e.target.value as 'PERCENTAGE' | 'FIXED')
            }
            className="input-boutique"
          >
            <option value="PERCENTAGE">Percentage (%)</option>
            <option value="FIXED">Fixed (IDR)</option>
          </select>
          <input
            required
            type="number"
            placeholder="Value"
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            className="input-boutique"
          />
          <input
            type="number"
            placeholder="Min Purchase"
            value={minPurchase}
            onChange={(e) => setMinPurchase(e.target.value)}
            className="input-boutique"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="input-boutique"
          />
        </div>
        <button type="submit" className="btn-primary text-xs">
          Create Voucher
        </button>
      </form>

      <div className="card-boutique overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-ivory-50 text-espresso-500 uppercase">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Discount</th>
              <th className="px-4 py-3">Min Purchase</th>
              <th className="px-4 py-3">Used</th>
              <th className="px-4 py-3">Expires</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE5E0]">
            {vouchers.map((v) => (
              <tr key={v.id}>
                <td className="px-4 py-3 font-mono font-semibold">{v.code}</td>
                <td className="px-4 py-3">
                  {v.discountType === 'PERCENTAGE'
                    ? `${v.discountValue}%`
                    : formatIDR(v.discountValue)}
                </td>
                <td className="px-4 py-3">{formatIDR(v.minPurchase)}</td>
                <td className="px-4 py-3">
                  {v.usedCount}
                  {v.usageLimit ? ` / ${v.usageLimit}` : ''}
                </td>
                <td className="px-4 py-3">{formatDate(v.endDate)}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleActive(v)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      v.isActive
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-ivory-200 text-espresso-500'
                    }`}
                  >
                    {v.isActive ? 'Active' : 'Inactive'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
