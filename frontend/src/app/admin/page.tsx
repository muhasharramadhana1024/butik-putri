'use client';

import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { ApiResponse, apiFetch } from '@/lib/api';
import { formatDate, formatIDR } from '@/lib/format';
import { useLanguage } from '@/context/LanguageContext';

interface DashboardData {
  totalOrders: number;
  pendingOrders: number;
  totalCustomers: number;
  totalProducts: number;
  confirmedRevenue: number;
  lowStockCount: number;
  lowStockVariants: Array<{
    id: string;
    sku: string;
    size: string;
    color: string;
    stock: number;
    reservedStock: number;
    product: { name: string };
  }>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: string;
    totalAmount: string | number;
    createdAt: string;
    user: { email: string; profile?: { fullName: string } | null };
  }>;
  popularProducts: Array<{
    id: string;
    name: string;
    soldCount: number;
    regularPrice: string | number;
  }>;
}

export default function AdminOverviewPage() {
  const { t } = useLanguage();
  const [data, setData] = useState<DashboardData | null>(null);
  const [sweeping, setSweeping] = useState(false);
  const [sweepMsg, setSweepMsg] = useState<string | null>(null);

  const load = async () => {
    const res = await apiFetch<ApiResponse<DashboardData>>('/admin/dashboard');
    setData(res.data);
  };

  useEffect(() => {
    load();
  }, []);

  const handleExpireSweep = async () => {
    setSweeping(true);
    setSweepMsg(null);
    try {
      const res = await apiFetch<ApiResponse<{ expiredCount: number }>>(
        '/admin/orders/expire-stale',
        { method: 'POST' }
      );
      setSweepMsg(`Released ${res.data.expiredCount} expired reservation(s).`);
      await load();
    } finally {
      setSweeping(false);
    }
  };

  if (!data) {
    return <p className="text-sm text-espresso-500">Loading dashboard metrics...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-espresso-900">
            {t('admin.boutiqueOverview')}
          </h1>
          <p className="text-xs text-espresso-500">{t('admin.revenueNote')}</p>
        </div>
        <button
          type="button"
          onClick={handleExpireSweep}
          disabled={sweeping}
          className="btn-secondary px-4 py-2 text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${sweeping ? 'animate-spin' : ''}`} />
          {t('admin.runSweeper')}
        </button>
      </div>

      {sweepMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-800">
          {sweepMsg}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="card-boutique p-5">
          <p className="text-xs text-espresso-500">Confirmed Paid Revenue</p>
          <p className="mt-2 font-serif text-2xl font-semibold text-espresso-900">
            {formatIDR(data.confirmedRevenue)}
          </p>
        </div>
        <div className="card-boutique p-5">
          <p className="text-xs text-espresso-500">Total Orders ({data.pendingOrders} pending)</p>
          <p className="mt-2 font-serif text-2xl font-semibold text-espresso-900">
            {data.totalOrders}
          </p>
        </div>
        <div className="card-boutique p-5">
          <p className="text-xs text-espresso-500">Customers</p>
          <p className="mt-2 font-serif text-2xl font-semibold text-espresso-900">
            {data.totalCustomers}
          </p>
        </div>
        <div className="card-boutique p-5">
          <p className="text-xs text-espresso-500">Active Products</p>
          <p className="mt-2 font-serif text-2xl font-semibold text-espresso-900">
            {data.totalProducts}
          </p>
        </div>
        <div className="card-boutique p-5">
          <p className="text-xs text-espresso-500">Low-Stock Variants</p>
          <p className="mt-2 font-serif text-2xl font-semibold text-blush-500">
            {data.lowStockCount}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-boutique p-5">
          <h2 className="font-serif text-lg font-semibold text-espresso-900">
            Recent Orders
          </h2>
          <div className="mt-3 divide-y divide-[#EFE5E0] text-xs">
            {data.recentOrders.map((o) => (
              <div key={o.id} className="py-2.5 flex justify-between items-center">
                <div>
                  <p className="font-semibold text-espresso-900">{o.orderNumber}</p>
                  <p className="text-espresso-500">
                    {o.user.profile?.fullName || o.user.email} • {formatDate(o.createdAt)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{formatIDR(o.totalAmount)}</p>
                  <span className="text-[11px] text-champagne-700">
                    {o.status.replace('_', ' ')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card-boutique p-5">
          <h2 className="font-serif text-lg font-semibold text-espresso-900">
            Low-Stock Alerts
          </h2>
          <div className="mt-3 divide-y divide-[#EFE5E0] text-xs">
            {data.lowStockVariants.length === 0 ? (
              <p className="py-4 text-espresso-500">All variants are well stocked.</p>
            ) : (
              data.lowStockVariants.map((v) => (
                <div key={v.id} className="py-2.5 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-espresso-900">{v.product.name}</p>
                    <p className="text-espresso-500">
                      {v.size} / {v.color} ({v.sku})
                    </p>
                  </div>
                  <span className="font-semibold text-blush-600">
                    {Math.max(0, v.stock - v.reservedStock)} avail
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
