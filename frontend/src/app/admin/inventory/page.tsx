'use client';

import React, { useEffect, useState } from 'react';
import { ApiResponse, apiFetch } from '@/lib/api';
import { formatDateTime } from '@/lib/format';

interface InventoryResponse {
  variants: Array<{
    id: string;
    sku: string;
    size: string;
    color: string;
    stock: number;
    reservedStock: number;
    product: { name: string };
  }>;
  movements: Array<{
    id: string;
    type: string;
    quantityChange: number;
    previousStock: number;
    newStock: number;
    notes: string | null;
    createdAt: string;
    variant: { sku: string; size: string; color: string; product: { name: string } };
  }>;
}

export default function AdminInventoryPage() {
  const [data, setData] = useState<InventoryResponse | null>(null);
  const [variantId, setVariantId] = useState('');
  const [type, setType] = useState<'STOCK_ADDITION' | 'STOCK_REDUCTION'>('STOCK_ADDITION');
  const [quantity, setQuantity] = useState('5');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const res = await apiFetch<ApiResponse<InventoryResponse>>('/admin/inventory');
    setData(res.data);
    if (res.data.variants[0] && !variantId) {
      setVariantId(res.data.variants[0].id);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/admin/inventory/adjust', {
        method: 'POST',
        body: JSON.stringify({
          variantId,
          type,
          quantity: Number(quantity),
          notes: notes || undefined,
        }),
      });
      setNotes('');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (!data) return <p className="text-sm text-espresso-500">Loading inventory...</p>;

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl font-semibold text-espresso-900">
        Inventory &amp; Stock Movements
      </h1>

      {error && (
        <div className="rounded-xl bg-blush-50 px-4 py-3 text-xs text-blush-600">
          {error}
        </div>
      )}

      <form onSubmit={handleAdjust} className="card-boutique p-6 space-y-4">
        <h2 className="font-serif text-lg font-semibold text-espresso-900">
          Adjust Variant Stock
        </h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <select
            value={variantId}
            onChange={(e) => setVariantId(e.target.value)}
            className="input-boutique sm:col-span-2"
          >
            {data.variants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.product.name} ({v.size}/{v.color}) — Stock: {v.stock}
              </option>
            ))}
          </select>
          <select
            value={type}
            onChange={(e) =>
              setType(e.target.value as 'STOCK_ADDITION' | 'STOCK_REDUCTION')
            }
            className="input-boutique"
          >
            <option value="STOCK_ADDITION">Add Stock</option>
            <option value="STOCK_REDUCTION">Reduce Stock</option>
          </select>
          <input
            type="number"
            min={1}
            required
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="input-boutique"
          />
        </div>
        <div className="flex gap-3">
          <input
            placeholder="Adjustment reason / notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input-boutique flex-1"
          />
          <button type="submit" className="btn-primary text-xs">
            Apply Adjustment
          </button>
        </div>
      </form>

      <div className="card-boutique overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-ivory-50 text-espresso-500 uppercase">
            <tr>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Product / Variant</th>
              <th className="px-4 py-3">Total Stock</th>
              <th className="px-4 py-3">Reserved</th>
              <th className="px-4 py-3">Available</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE5E0]">
            {data.variants.map((v) => (
              <tr key={v.id}>
                <td className="px-4 py-3 font-mono">{v.sku}</td>
                <td className="px-4 py-3">
                  {v.product.name} ({v.size} / {v.color})
                </td>
                <td className="px-4 py-3">{v.stock}</td>
                <td className="px-4 py-3 text-champagne-700">{v.reservedStock}</td>
                <td className="px-4 py-3 font-semibold">
                  {Math.max(0, v.stock - v.reservedStock)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card-boutique p-5">
        <h2 className="font-serif text-lg font-semibold text-espresso-900">
          Recent Inventory Movements
        </h2>
        <div className="mt-3 divide-y divide-[#EFE5E0] text-xs">
          {data.movements.map((m) => (
            <div key={m.id} className="py-2.5 flex justify-between gap-4">
              <div>
                <p className="font-medium text-espresso-900">
                  {m.type} — {m.variant.product.name} ({m.variant.sku})
                </p>
                <p className="text-espresso-500">{m.notes}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-semibold">
                  {m.quantityChange > 0 ? `+${m.quantityChange}` : m.quantityChange}
                </p>
                <p className="text-espresso-500">{formatDateTime(m.createdAt)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
