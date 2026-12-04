'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Minus,
  Plus,
  Trash2,
  Ticket,
  ShieldAlert,
  CheckCircle2,
  ShoppingBag,
} from 'lucide-react';
import { ApiResponse, apiFetch } from '@/lib/api';
import { Address, CartData, Order } from '@/types';
import { formatIDR } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';

export default function CartPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { t } = useLanguage();

  const [cart, setCart] = useState<CartData | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [voucherInput, setVoucherInput] = useState('');
  const [appliedVoucherCode, setAppliedVoucherCode] = useState('');
  const [shippingNotes, setShippingNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<{
    order: Order;
    paymentNotice: string;
  } | null>(null);

  const loadCart = async (voucherCode?: string) => {
    const q = voucherCode ? `?voucherCode=${encodeURIComponent(voucherCode)}` : '';
    const res = await apiFetch<ApiResponse<CartData>>(`/cart${q}`);
    setCart(res.data);
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push('/login');
      return;
    }

    async function init() {
      setLoading(true);
      try {
        const [cartRes, addrRes] = await Promise.all([
          apiFetch<ApiResponse<CartData>>('/cart'),
          apiFetch<ApiResponse<Address[]>>('/customer/addresses'),
        ]);
        setCart(cartRes.data);
        setAddresses(addrRes.data);
        const def = addrRes.data.find((a) => a.isDefault) || addrRes.data[0];
        if (def) setSelectedAddressId(def.id);
      } catch {
        setError('Unable to load shopping bag.');
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [user, authLoading, router]);

  const handleQty = async (itemId: string, quantity: number) => {
    setError(null);
    try {
      const res = await apiFetch<ApiResponse<CartData>>(`/cart/items/${itemId}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity }),
      });
      setCart(res.data);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleRemove = async (itemId: string) => {
    setError(null);
    try {
      const res = await apiFetch<ApiResponse<CartData>>(`/cart/items/${itemId}`, {
        method: 'DELETE',
      });
      setCart(res.data);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleApplyVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const code = voucherInput.trim().toUpperCase();
    setAppliedVoucherCode(code);
    await loadCart(code);
  };

  const handleCheckout = async () => {
    if (!selectedAddressId) {
      setError('Please select or create a delivery address before placing your order.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<
        ApiResponse<{ order: Order; paymentNotice: string }>
      >('/orders/checkout', {
        method: 'POST',
        body: JSON.stringify({
          addressId: selectedAddressId,
          voucherCode: appliedVoucherCode || undefined,
          shippingNotes: shippingNotes || undefined,
        }),
      });
      setCreatedResult(res.data);
      setCart(null);
    } catch (err) {
      setError((err as Error).message || 'Checkout failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || authLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-espresso-500">
        {t('cart.loading')}
      </div>
    );
  }

  if (createdResult) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14">
        <div className="card-boutique p-8 text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blush-50 text-blush-500">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
            Order #{createdResult.order.orderNumber}
          </p>
          <h1 className="font-serif text-3xl font-semibold text-espresso-900">
            {t('cart.reservedTitle')}
          </h1>
          <div className="rounded-2xl border border-champagne-300 bg-champagne-100/50 p-5 text-sm leading-relaxed text-espresso-700 dark:border-[#463834]">
            {createdResult.paymentNotice}
          </div>
          <p className="text-xs text-espresso-500">
            {t('cart.totalReserved')}:{' '}
            <strong className="text-espresso-900">
              {formatIDR(createdResult.order.totalAmount)}
            </strong>{' '}
            • {t('cart.status')}: <strong>PENDING PAYMENT</strong>
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href={`/payment?orderId=${createdResult.order.id}`}
              className="btn-primary text-xs"
            >
              {t('cart.proceedPayment')}
            </Link>
            <Link
              href={`/dashboard/orders/${createdResult.order.id}`}
              className="btn-secondary text-xs"
            >
              {t('cart.viewOrderDetails')}
            </Link>
            <Link href="/catalog" className="btn-secondary text-xs">
              {t('cart.continueBrowsing')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="card-boutique p-10 space-y-4">
          <ShoppingBag className="mx-auto h-10 w-10 text-blush-400" />
          <h1 className="font-serif text-3xl font-semibold text-espresso-900">
            {t('cart.emptyTitle')}
          </h1>
          <p className="text-sm text-espresso-500">{t('cart.emptyDesc')}</p>
          <Link href="/catalog" className="btn-primary inline-flex">
            {t('cart.discoverBtn')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-serif text-3xl font-semibold text-espresso-900 sm:text-4xl">
        {t('cart.title')}
      </h1>

      {error && (
        <div className="mt-4 rounded-xl border border-blush-200 bg-blush-50 px-4 py-3 text-xs text-blush-600">
          {error}
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Cart items */}
        <div className="lg:col-span-7 space-y-4">
          {cart.items.map((item) => (
            <div key={item.id} className="card-boutique flex gap-4 p-4">
              <img
                src={
                  item.product.imageUrl ||
                  'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=400&q=80'
                }
                alt={item.product.name}
                className="h-28 w-22 rounded-xl object-cover shrink-0"
              />
              <div className="flex flex-1 flex-col justify-between">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link
                      href={`/products/${item.product.slug}`}
                      className="font-serif text-lg font-medium text-espresso-900 hover:text-blush-500"
                    >
                      {item.product.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-espresso-500">
                      Size: {item.variant.size} • Color: {item.variant.color}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-espresso-900">
                      {formatIDR(item.unitPrice)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemove(item.id)}
                    aria-label="Remove item"
                    className="rounded-full p-1.5 text-espresso-500 hover:bg-blush-50 hover:text-blush-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <div className="inline-flex items-center rounded-full border border-[#E5D8D1] bg-ivory-50 px-1.5 py-0.5">
                    <button
                      type="button"
                      disabled={item.quantity <= 1}
                      onClick={() => handleQty(item.id, item.quantity - 1)}
                      className="p-1.5 text-espresso-700 disabled:opacity-40"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-7 text-center text-xs font-medium">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      disabled={item.quantity >= item.availableStock}
                      onClick={() => handleQty(item.id, item.quantity + 1)}
                      className="p-1.5 text-espresso-700 disabled:opacity-40"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                  <span className="text-sm font-semibold text-espresso-900">
                    {formatIDR(item.lineTotal)}
                  </span>
                </div>
              </div>
            </div>
          ))}

          {/* Delivery Address Selection */}
          <div className="card-boutique p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-espresso-900">
                Delivery Address
              </h2>
              <Link
                href="/dashboard/addresses"
                className="text-xs font-medium text-blush-500 hover:underline"
              >
                Manage Addresses
              </Link>
            </div>

            {addresses.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E5D8D1] p-4 text-xs text-espresso-500">
                No saved Indonesian delivery addresses yet.{' '}
                <Link
                  href="/dashboard/addresses"
                  className="font-semibold text-blush-500 underline"
                >
                  Add an address
                </Link>{' '}
                to complete checkout.
              </div>
            ) : (
              <div className="space-y-2.5">
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-xs transition-colors ${
                      selectedAddressId === addr.id
                        ? 'border-blush-400 bg-blush-50/40'
                        : 'border-[#EFE5E0] bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="address"
                      checked={selectedAddressId === addr.id}
                      onChange={() => setSelectedAddressId(addr.id)}
                      className="mt-0.5 accent-blush-500"
                    />
                    <div>
                      <p className="font-semibold text-espresso-900">
                        {addr.label} — {addr.recipientName} ({addr.phone})
                      </p>
                      <p className="mt-1 text-espresso-500">
                        {addr.streetAddress}, {addr.village}, {addr.district}, {addr.city},{' '}
                        {addr.province} {addr.postalCode}
                      </p>
                    </div>
                  </label>
                ))}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-espresso-700">
                Order Notes (optional)
              </label>
              <input
                type="text"
                value={shippingNotes}
                onChange={(e) => setShippingNotes(e.target.value)}
                placeholder="Gift note or delivery preference..."
                className="input-boutique"
              />
            </div>
          </div>
        </div>

        {/* Summary & Voucher */}
        <div className="lg:col-span-5">
          <div className="card-boutique p-6 space-y-5 sticky top-24">
            <h2 className="font-serif text-xl font-semibold text-espresso-900">
              Order Summary
            </h2>

            <form onSubmit={handleApplyVoucher} className="flex gap-2">
              <div className="relative flex-1">
                <Ticket className="absolute left-3 top-3 h-4 w-4 text-espresso-500" />
                <input
                  type="text"
                  value={voucherInput}
                  onChange={(e) => setVoucherInput(e.target.value)}
                  placeholder="Voucher code (e.g. PUTRIWELCOME)"
                  className="input-boutique pl-9 uppercase"
                />
              </div>
              <button type="submit" className="btn-secondary px-4 py-2 text-xs">
                Apply
              </button>
            </form>

            {cart.voucherError && (
              <p className="text-xs text-blush-600">{cart.voucherError}</p>
            )}
            {cart.appliedVoucher && (
              <p className="text-xs text-emerald-700">
                Applied <strong>{cart.appliedVoucher.code}</strong>
              </p>
            )}

            <div className="space-y-2.5 border-t border-[#EFE5E0] pt-4 text-sm">
              <div className="flex justify-between text-espresso-700">
                <span>Subtotal ({cart.itemCount} items)</span>
                <span>{formatIDR(cart.subtotal)}</span>
              </div>
              {cart.discountAmount > 0 && (
                <div className="flex justify-between text-blush-500">
                  <span>Voucher Discount</span>
                  <span>-{formatIDR(cart.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-espresso-500 text-xs">
                <span>Shipping</span>
                <span>Calculated manually by boutique</span>
              </div>
              <div className="flex justify-between border-t border-[#EFE5E0] pt-3 text-base font-semibold text-espresso-900">
                <span>Total</span>
                <span>{formatIDR(cart.totalAmount)}</span>
              </div>
            </div>

            <div className="rounded-xl border border-champagne-300 bg-champagne-100/50 p-3.5 text-xs leading-relaxed text-espresso-700 flex gap-2.5">
              <ShieldAlert className="h-4 w-4 shrink-0 text-champagne-700 mt-0.5" />
              <span>
                Online payment is currently pending setup. Placing this order reserves your
                items for 24 hours without charging you.
              </span>
            </div>

            <button
              type="button"
              disabled={submitting || addresses.length === 0}
              onClick={handleCheckout}
              className="btn-primary w-full"
            >
              {submitting ? 'Reserving Order...' : 'Place Order & Reserve Stock'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
