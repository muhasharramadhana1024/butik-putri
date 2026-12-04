'use client';

import React, { useEffect, useState } from 'react';
import { PaginatedResponse, apiFetch } from '@/lib/api';
import { formatDate } from '@/lib/format';

interface CustomerRow {
  id: string;
  email: string;
  status: 'ACTIVE' | 'SUSPENDED';
  createdAt: string;
  profile?: { fullName: string; phone: string | null } | null;
  _count: { orders: number };
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [search, setSearch] = useState('');

  const load = async () => {
    const q = search ? `?search=${encodeURIComponent(search)}` : '';
    const res = await apiFetch<PaginatedResponse<CustomerRow>>(`/admin/customers${q}`);
    setCustomers(res.data);
  };

  useEffect(() => {
    load();
  }, [search]);

  const toggleStatus = async (c: CustomerRow) => {
    const next = c.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    await apiFetch(`/admin/customers/${c.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: next }),
    });
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif text-3xl font-semibold text-espresso-900">
          Customers
        </h1>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or email..."
          className="input-boutique w-64"
        />
      </div>

      <div className="card-boutique overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-ivory-50 text-espresso-500 uppercase">
            <tr>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Orders</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE5E0]">
            {customers.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3 font-medium text-espresso-900">
                  {c.profile?.fullName || 'Customer'}
                </td>
                <td className="px-4 py-3 text-espresso-500">{c.email}</td>
                <td className="px-4 py-3">{c._count.orders}</td>
                <td className="px-4 py-3">{formatDate(c.createdAt)}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleStatus(c)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      c.status === 'ACTIVE'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-blush-50 text-blush-600'
                    }`}
                  >
                    {c.status}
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
