'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { MessageCircle, Truck, ShieldAlert, Star } from 'lucide-react';
import { ApiResponse, apiFetch } from '@/lib/api';
import { Order } from '@/types';
import { buildWhatsAppUrl, formatDateTime, formatIDR } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { settings } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewForm, setReviewForm] = useState<{
    orderItemId: string;
    rating: number;
    comment: string;
  } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<ApiResponse<Order>>(`/orders/${id}`);
      setOrder(res.data);
    } catch {
      setOrder(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleCancel = async () => {
    if (!order || !window.confirm('Cancel this order and release reserved stock?')) return;
    setError(null);
    try {
      await apiFetch(`/orders/${order.id}/cancel`, { method: 'POST' });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewForm) return;
    setError(null);
    try {
      await apiFetch('/reviews', {
        method: 'POST',
        body: JSON.stringify(reviewForm),
      });
      setReviewForm(null);
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (loading) return <p className="text-sm text-espresso-500">Loading order...</p>;
  if (!order) return <p className="text-sm text-blush-600">Order not found.</p>;

  const whatsapp =
    settings?.whatsappNumber || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '6281234567890';
  const waOrderUrl = buildWhatsAppUrl(
    whatsapp,
    `Halo BUTIK PUTRI, saya ingin menanyakan pesanan #${order.orderNumber}.`
  );

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl bg-blush-50 px-4 py-3 text-xs text-blush-600">
          {error}
        </div>
      )}

      <div className="card-boutique p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
              Order Details
            </p>
            <h1 className="mt-1 font-serif text-2xl font-semibold text-espresso-900">
              {order.orderNumber}
            </h1>
            <p className="mt-1 text-xs text-espresso-500">
              Created {formatDateTime(order.createdAt)} • Reservation expires{' '}
              {formatDateTime(order.reservationExpiresAt)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-champagne-100 px-3.5 py-1.5 text-xs font-semibold text-champagne-700">
              {order.status.replace('_', ' ')}
            </span>
            {order.status === 'PENDING_PAYMENT' && (
              <>
                <Link
                  href={`/payment?orderId=${order.id}`}
                  className="btn-primary px-4 py-1.5 text-xs"
                >
                  Payment Page
                </Link>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="btn-secondary px-4 py-1.5 text-xs text-blush-600"
                >
                  Cancel Order
                </button>
              </>
            )}
          </div>
        </div>

        {order.status === 'PENDING_PAYMENT' && (
          <div className="flex items-start gap-3 rounded-2xl border border-champagne-300 bg-champagne-100/50 p-4 text-xs leading-relaxed text-espresso-700">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-champagne-700" />
            <span>
              Your order has been created successfully. Payment options are currently being
              prepared. Your order will be processed once a payment method becomes available
              and payment is confirmed.
            </span>
          </div>
        )}
      </div>

      {/* Items */}
      <div className="card-boutique p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold text-espresso-900">Items</h2>
        <div className="divide-y divide-[#EFE5E0]">
          {order.items.map((item) => (
            <div key={item.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium text-sm text-espresso-900">
                  {item.productNameSnapshot}
                </p>
                <p className="text-xs text-espresso-500">
                  {item.variantSizeSnapshot} / {item.variantColorSnapshot} • SKU:{' '}
                  {item.skuSnapshot} • Qty: {item.quantity}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-espresso-900">
                  {formatIDR(item.lineTotal)}
                </span>
                {order.status === 'COMPLETED' && order.paidAt && !item.review && (
                  <button
                    type="button"
                    onClick={() =>
                      setReviewForm({ orderItemId: item.id, rating: 5, comment: '' })
                    }
                    className="btn-secondary px-3 py-1 text-xs"
                  >
                    <Star className="h-3.5 w-3.5 text-champagne-500" />
                    Write Review
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {reviewForm && (
          <form
            onSubmit={handleSubmitReview}
            className="mt-4 rounded-2xl border border-[#EFE5E0] bg-ivory-50 p-4 space-y-3"
          >
            <h3 className="text-sm font-semibold text-espresso-900">Submit Review</h3>
            <div className="flex items-center gap-2 text-xs">
              <span>Rating:</span>
              <select
                value={reviewForm.rating}
                onChange={(e) =>
                  setReviewForm({ ...reviewForm, rating: Number(e.target.value) })
                }
                className="input-boutique w-24"
              >
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>
                    {r} Stars
                  </option>
                ))}
              </select>
            </div>
            <textarea
              required
              minLength={5}
              rows={3}
              value={reviewForm.comment}
              onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
              placeholder="Share your thoughts on fabric, fit, and styling..."
              className="input-boutique"
            />
            <div className="flex gap-2">
              <button type="submit" className="btn-primary text-xs">
                Submit Review
              </button>
              <button
                type="button"
                onClick={() => setReviewForm(null)}
                className="btn-secondary text-xs"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="border-t border-[#EFE5E0] pt-4 space-y-1.5 text-sm">
          <div className="flex justify-between text-espresso-700">
            <span>Subtotal</span>
            <span>{formatIDR(order.subtotal)}</span>
          </div>
          {Number(order.discountAmount) > 0 && (
            <div className="flex justify-between text-blush-500">
              <span>Discount</span>
              <span>-{formatIDR(order.discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between text-espresso-700">
            <span>Shipping Cost</span>
            <span>{formatIDR(order.shippingCost)}</span>
          </div>
          <div className="flex justify-between font-semibold text-espresso-900 pt-2 border-t border-[#EFE5E0]">
            <span>Total</span>
            <span>{formatIDR(order.totalAmount)}</span>
          </div>
        </div>
      </div>

      {/* Shipping & WhatsApp */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="card-boutique p-6 space-y-2 text-xs text-espresso-700">
          <div className="flex items-center gap-2 text-sm font-serif font-semibold text-espresso-900">
            <Truck className="h-4 w-4 text-blush-400" />
            Delivery &amp; Shipment
          </div>
          <p className="font-semibold text-espresso-900 pt-1">
            {order.shippingRecipient} ({order.shippingPhone})
          </p>
          <p>
            {order.shippingStreet}, {order.shippingVillage}, {order.shippingDistrict},{' '}
            {order.shippingCity}, {order.shippingProvince} {order.shippingPostalCode}
          </p>
          {order.shipment && (
            <div className="mt-3 rounded-xl bg-ivory-50 p-3 space-y-1">
              <p>
                Status: <strong>{order.shipment.status.replace('_', ' ')}</strong>
              </p>
              {order.shipment.courierName && (
                <p>Courier: {order.shipment.courierName}</p>
              )}
              {order.shipment.trackingNumber && (
                <p>Tracking (Resi): {order.shipment.trackingNumber}</p>
              )}
              {order.shipment.notes && <p>Notes: {order.shipment.notes}</p>}
            </div>
          )}
        </div>

        <div className="card-boutique p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-serif text-lg font-semibold text-espresso-900">
              Need Assistance?
            </h2>
            <p className="mt-1 text-xs text-espresso-500">
              Contact our boutique team directly via WhatsApp regarding this order.
            </p>
          </div>
          <a
            href={waOrderUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary mt-4 text-xs"
          >
            <MessageCircle className="h-4 w-4" />
            Inquire About Order on WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}
