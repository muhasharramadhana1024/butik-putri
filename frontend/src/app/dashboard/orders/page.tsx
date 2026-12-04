'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { PaginatedResponse, apiFetch } from '@/lib/api';
import { Order } from '@/types';
import { formatDate, formatIDR } from '@/lib/format';

export default function CustomerOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<PaginatedResponse<Order>>('/orders?limit=20')
      .then((res) => setOrders(res.data))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-2xl font-semibold text-espresso-900">
        Order History
      </h1>

      {loading ? (
        <p className="text-sm text-espresso-500">Loading orders...</p>
      ) : orders.length === 0 ? (
        <div className="card-boutique p-10 text-center space-y-3">
          <p className="text-sm text-espresso-500">No orders placed yet.</p>
          <Link href="/catalog" className="btn-primary text-xs">
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="card-boutique p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE5E0] pb-3">
                <div>
                  <p className="font-semibold text-sm text-espresso-900">
                    {order.orderNumber}
                  </p>
                  <p className="text-xs text-espresso-500">
                    Placed on {formatDate(order.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-champagne-100 px-3 py-1 text-[11px] font-semibold text-champagne-700">
                    {order.status.replace('_', ' ')}
                  </span>
                  <Link
                    href={`/dashboard/orders/${order.id}`}
                    className="btn-secondary px-3.5 py-1.5 text-xs"
                  >
                    Details
                  </Link>
                </div>
              </div>

              <div className="space-y-2 text-xs text-espresso-700">
                {order.items.map((item) => (
                  <div key={item.id} className="flex justify-between">
                    <span>
                      {item.productNameSnapshot} ({item.variantSizeSnapshot} /{' '}
                      {item.variantColorSnapshot}) × {item.quantity}
                    </span>
                    <span className="font-medium">{formatIDR(item.lineTotal)}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between border-t border-[#EFE5E0] pt-3 text-sm font-semibold text-espresso-900">
                <span>Total</span>
                <span>{formatIDR(order.totalAmount)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
