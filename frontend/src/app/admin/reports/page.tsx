'use client';

import React, { useEffect, useState } from 'react';
import { ApiResponse, apiFetch } from '@/lib/api';
import { formatIDR } from '@/lib/format';

interface ReportData {
  confirmedPaidOrders: number;
  totalCreatedOrders: number;
  confirmedRevenue: number;
  series: Array<{ label: string; orders: number; revenue: number }>;
  bestSellingProducts: Array<{
    productId: string;
    name: string;
    unitsSold: number;
    revenue: number;
  }>;
}

export default function AdminReportsPage() {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'annual'>(
    'daily'
  );
  const [startDate, setStartDate] = useState(
    new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [report, setReport] = useState<ReportData | null>(null);

  useEffect(() => {
    const q = new URLSearchParams({ period, startDate, endDate });
    apiFetch<ApiResponse<ReportData>>(`/admin/reports?${q.toString()}`)
      .then((res) => setReport(res.data))
      .catch(() => {});
  }, [period, startDate, endDate]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold text-espresso-900">
          Sales Reports
        </h1>
        <p className="text-xs text-espresso-500">
          Only confirmed paid orders contribute to revenue.
        </p>
      </div>

      <div className="card-boutique p-5 flex flex-wrap gap-3 items-center">
        <select
          value={period}
          onChange={(e) =>
            setPeriod(e.target.value as 'daily' | 'weekly' | 'monthly' | 'annual')
          }
          className="input-boutique w-40"
        >
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
          <option value="monthly">Monthly</option>
          <option value="annual">Annual</option>
        </select>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="input-boutique w-44"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="input-boutique w-44"
        />
      </div>

      {report && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="card-boutique p-5">
              <p className="text-xs text-espresso-500">Confirmed Revenue</p>
              <p className="mt-1 font-serif text-2xl font-semibold text-espresso-900">
                {formatIDR(report.confirmedRevenue)}
              </p>
            </div>
            <div className="card-boutique p-5">
              <p className="text-xs text-espresso-500">Confirmed Paid Orders</p>
              <p className="mt-1 font-serif text-2xl font-semibold text-espresso-900">
                {report.confirmedPaidOrders}
              </p>
            </div>
            <div className="card-boutique p-5">
              <p className="text-xs text-espresso-500">Total Created Orders</p>
              <p className="mt-1 font-serif text-2xl font-semibold text-espresso-900">
                {report.totalCreatedOrders}
              </p>
            </div>
          </div>

          <div className="card-boutique p-6">
            <h2 className="font-serif text-lg font-semibold text-espresso-900">
              Revenue Breakdown ({period})
            </h2>
            {report.series.length === 0 ? (
              <p className="mt-4 text-xs text-espresso-500">
                No confirmed paid transactions in this date range yet.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-[#EFE5E0] text-xs">
                {report.series.map((row) => (
                  <div key={row.label} className="py-2.5 flex justify-between">
                    <span className="font-medium">{row.label}</span>
                    <span>
                      {row.orders} order(s) • <strong>{formatIDR(row.revenue)}</strong>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
