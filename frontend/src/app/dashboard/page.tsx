'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Package, Bell, ShoppingBag } from 'lucide-react';
import { ApiResponse, PaginatedResponse, apiFetch } from '@/lib/api';
import { Order } from '@/types';
import { formatDate, formatIDR } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';

export default function CustomerOverviewPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [orders, setOrders] = useState<Order[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    apiFetch<PaginatedResponse<Order>>('/orders?limit=4')
      .then((res) => setOrders(res.data))
      .catch(() => {});
    apiFetch<ApiResponse<{ unreadCount: number }>>('/notifications')
      .then((res) => setUnreadCount(res.data.unreadCount))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div className="card-boutique p-6 sm:p-8 bg-gradient-to-r from-white to-blush-50/40 dark:from-[#231C1A] dark:to-[#281B1E]">
        <p className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
          {t('auth.welcomeBack')}
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-espresso-900">
          {t('dashboard.hello', { name: user?.fullName || '' })}
        </h1>
        <p className="mt-2 text-sm text-espresso-500">{t('dashboard.welcomeDesc')}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Link href="/dashboard/orders" className="card-boutique p-5 hover:border-blush-400">
          <Package className="h-5 w-5 text-blush-400" />
          <p className="mt-3 text-2xl font-semibold text-espresso-900">{orders.length}</p>
          <p className="text-xs text-espresso-500">{t('dashboard.recentOrders')}</p>
        </Link>
        <Link
          href="/dashboard/notifications"
          className="card-boutique p-5 hover:border-blush-400"
        >
          <Bell className="h-5 w-5 text-blush-400" />
          <p className="mt-3 text-2xl font-semibold text-espresso-900">{unreadCount}</p>
          <p className="text-xs text-espresso-500">{t('dashboard.unreadNotif')}</p>
        </Link>
        <Link href="/cart" className="card-boutique p-5 hover:border-blush-400">
          <ShoppingBag className="h-5 w-5 text-blush-400" />
          <p className="mt-3 text-sm font-semibold text-espresso-900">
            {t('dashboard.shoppingBag')}
          </p>
          <p className="text-xs text-espresso-500">{t('dashboard.proceedCheckout')}</p>
        </Link>
      </div>

      <div className="card-boutique p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-semibold text-espresso-900">
            {t('dashboard.recentOrders')}
          </h2>
          <Link
            href="/dashboard/orders"
            className="text-xs font-medium text-blush-500 hover:underline"
          >
            {t('home.viewAll')}
          </Link>
        </div>

        {orders.length === 0 ? (
          <div className="py-8 text-center text-sm text-espresso-500">
            {t('dashboard.noOrders')}{' '}
            <Link href="/catalog" className="text-blush-500 underline">
              {t('home.exploreBtn')}
            </Link>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-[#EFE5E0]">
            {orders.map((order) => (
              <Link
                key={order.id}
                href={`/dashboard/orders/${order.id}`}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm hover:bg-ivory-50 px-2 rounded-xl"
              >
                <div>
                  <p className="font-semibold text-espresso-900">{order.orderNumber}</p>
                  <p className="text-xs text-espresso-500">
                    {formatDate(order.createdAt)} • {order.items.length} item(s)
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-espresso-900">
                    {formatIDR(order.totalAmount)}
                  </p>
                  <span className="inline-block rounded-full bg-champagne-100 px-2.5 py-0.5 text-[11px] font-medium text-champagne-700">
                    {order.status.replace('_', ' ')}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
