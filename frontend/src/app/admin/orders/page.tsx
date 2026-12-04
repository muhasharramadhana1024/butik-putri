'use client';

import React, { useEffect, useState } from 'react';
import { PaginatedResponse, apiFetch } from '@/lib/api';
import { Order } from '@/types';
import { formatDate, formatIDR } from '@/lib/format';

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editingShip, setEditingShip] = useState<{
    shipmentId: string;
    courierName: string;
    trackingNumber: string;
    shippingCost: string;
    status: string;
    notes: string;
  } | null>(null);

  const load = async () => {
    const res = await apiFetch<PaginatedResponse<Order>>('/orders?scope=all&limit=30');
    setOrders(res.data);
  };

  useEffect(() => {
    load();
  }, []);

  const handleStatusChange = async (orderId: string, status: string) => {
    setError(null);
    try {
      await apiFetch(`/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleShipmentSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingShip) return;
    setError(null);
    try {
      await apiFetch(`/shipments/admin/${editingShip.shipmentId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          courierName: editingShip.courierName || undefined,
          trackingNumber: editingShip.trackingNumber || undefined,
          shippingCost: Number(editingShip.shippingCost || 0),
          status: editingShip.status,
          notes: editingShip.notes || null,
        }),
      });
      setEditingShip(null);
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl font-semibold text-espresso-900">
        Orders &amp; Shipping Management
      </h1>

      {error && (
        <div className="rounded-xl bg-blush-50 px-4 py-3 text-xs text-blush-600">
          {error}
        </div>
      )}

      {editingShip && (
        <form onSubmit={handleShipmentSave} className="card-boutique p-6 space-y-4">
          <h2 className="font-serif text-lg font-semibold text-espresso-900">
            Update Shipment Details
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              placeholder="Courier (e.g. JNE, J&T, SiCepat)"
              value={editingShip.courierName}
              onChange={(e) =>
                setEditingShip({ ...editingShip, courierName: e.target.value })
              }
              className="input-boutique"
            />
            <input
              placeholder="Tracking Number (Resi)"
              value={editingShip.trackingNumber}
              onChange={(e) =>
                setEditingShip({ ...editingShip, trackingNumber: e.target.value })
              }
              className="input-boutique"
            />
            <input
              type="number"
              placeholder="Shipping Cost (IDR)"
              value={editingShip.shippingCost}
              onChange={(e) =>
                setEditingShip({ ...editingShip, shippingCost: e.target.value })
              }
              className="input-boutique"
            />
            <select
              value={editingShip.status}
              onChange={(e) =>
                setEditingShip({ ...editingShip, status: e.target.value })
              }
              className="input-boutique"
            >
              {['NOT_SHIPPED', 'PREPARING', 'SHIPPED', 'IN_TRANSIT', 'DELIVERED'].map(
                (s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                )
              )}
            </select>
          </div>
          <input
            placeholder="Shipping Notes"
            value={editingShip.notes}
            onChange={(e) => setEditingShip({ ...editingShip, notes: e.target.value })}
            className="input-boutique"
          />
          <div className="flex gap-2">
            <button type="submit" className="btn-primary text-xs">
              Save Shipment
            </button>
            <button
              type="button"
              onClick={() => setEditingShip(null)}
              className="btn-secondary text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {orders.map((order) => (
          <div key={order.id} className="card-boutique p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-sm text-espresso-900">
                  {order.orderNumber} — {order.shippingRecipient}
                </p>
                <p className="text-espresso-500">
                  {order.user?.email} • {formatDate(order.createdAt)} •{' '}
                  {formatIDR(order.totalAmount)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={order.status}
                  onChange={(e) => handleStatusChange(order.id, e.target.value)}
                  className="input-boutique w-44 py-1.5 text-xs"
                >
                  {[
                    'PENDING_PAYMENT',
                    'PROCESSING',
                    'PACKED',
                    'SHIPPED',
                    'COMPLETED',
                    'CANCELLED',
                    'EXPIRED',
                  ].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                {order.shipment && (
                  <button
                    type="button"
                    onClick={() =>
                      setEditingShip({
                        shipmentId: order.shipment!.id,
                        courierName: order.shipment!.courierName || '',
                        trackingNumber: order.shipment!.trackingNumber || '',
                        shippingCost: String(order.shipment!.shippingCost || 0),
                        status: order.shipment!.status,
                        notes: order.shipment!.notes || '',
                      })
                    }
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    Shipping
                  </button>
                )}
              </div>
            </div>
            <p className="text-espresso-500">
              Ship to: {order.shippingStreet}, {order.shippingCity},{' '}
              {order.shippingProvince} {order.shippingPostalCode}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
