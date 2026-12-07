'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CreditCard,
  QrCode,
  Wallet,
  Building2,
  ShieldCheck,
  ShieldAlert,
  Lock,
  MessageCircle,
  ArrowLeft,
  Loader2,
} from 'lucide-react';
import { ApiResponse, PaginatedResponse, apiFetch } from '@/lib/api';
import { Order } from '@/types';
import { buildWhatsAppUrl, formatDateTime, formatIDR } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';

declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        callbacks?: {
          onSuccess?: () => void;
          onPending?: () => void;
          onError?: () => void;
          onClose?: () => void;
        }
      ) => void;
    };
  }
}

interface PaymentConfig {
  enabled: boolean;
  provider: string;
  clientKey: string | null;
  isProduction: boolean;
}

const paymentMethods = [
  { name: 'Virtual Account (BCA, BNI, BRI, Mandiri)', icon: Building2 },
  { name: 'QRIS', icon: QrCode },
  { name: 'GoPay / ShopeePay / OVO', icon: Wallet },
  { name: 'Credit & Debit Cards', icon: CreditCard },
];

function PaymentContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const orderId = searchParams.get('orderId');
  const { user, settings } = useAuth();
  const { t } = useLanguage();

  const [config, setConfig] = useState<PaymentConfig | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [pendingOrders, setPendingOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<ApiResponse<PaymentConfig>>('/payments/config')
      .then((res) => {
        setConfig(res.data);
        if (res.data.enabled && res.data.clientKey) {
          const scriptId = 'midtrans-snap-script';
          if (!document.getElementById(scriptId)) {
            const script = document.createElement('script');
            script.id = scriptId;
            script.src = res.data.isProduction
              ? 'https://app.midtrans.com/snap/snap.js'
              : 'https://app.sandbox.midtrans.com/snap/snap.js';
            script.setAttribute('data-client-key', res.data.clientKey);
            script.async = true;
            document.body.appendChild(script);
          }
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    async function load() {
      setLoading(true);
      try {
        if (orderId) {
          const res = await apiFetch<ApiResponse<Order>>(`/orders/${orderId}`);
          setOrder(res.data);
        } else {
          const res = await apiFetch<PaginatedResponse<Order>>('/orders?limit=10');
          const pending = res.data.filter((o) => o.status === 'PENDING_PAYMENT');
          setPendingOrders(pending);
          if (pending[0]) setOrder(pending[0]);
        }
      } catch {
        setOrder(null);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [user, orderId]);

  const handlePayWithMidtrans = async () => {
    if (!order) return;
    setError(null);
    setPaying(true);

    try {
      const res = await apiFetch<
        ApiResponse<{
          snapToken: string;
          redirectUrl: string;
        }>
      >('/payments/midtrans/snap', {
        method: 'POST',
        body: JSON.stringify({ orderId: order.id }),
      });

      if (window.snap) {
        window.snap.pay(res.data.snapToken, {
          onSuccess: () => {
            router.push(`/dashboard/orders/${order.id}`);
          },
          onPending: () => {
            router.push(`/dashboard/orders/${order.id}`);
          },
          onError: () => {
            setError('Payment could not be completed. Please try again.');
          },
          onClose: () => {
            setPaying(false);
          },
        });
      } else if (res.data.redirectUrl) {
        window.location.href = res.data.redirectUrl;
      }
    } catch (err) {
      setError((err as Error).message || 'Failed to initiate Midtrans payment.');
      setPaying(false);
    }
  };

  const whatsapp =
    settings?.whatsappNumber || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '6281234567890';
  const waUrl = buildWhatsAppUrl(
    whatsapp,
    order
      ? `Halo BUTIK PUTRI, saya ingin menanyakan status pembayaran untuk pesanan #${order.orderNumber}.`
      : 'Halo BUTIK PUTRI, saya ingin bertanya mengenai metode pembayaran.'
  );

  const gatewayReady = Boolean(config?.enabled);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-champagne-300 bg-champagne-100/70 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-widest text-champagne-700">
            <ShieldCheck className="h-3.5 w-3.5 text-blush-400" />
            {t('payment.badge')}
          </span>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-espresso-900 sm:text-4xl">
            {t('payment.title')}
          </h1>
          <p className="mt-1 text-sm text-espresso-500">{t('payment.subtitle')}</p>
        </div>

        <Link href="/dashboard/orders" className="btn-secondary px-4 py-2 text-xs">
          <ArrowLeft className="h-3.5 w-3.5" />
          {t('payment.backOrders')}
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-blush-200 bg-blush-50 px-4 py-3 text-xs text-blush-600">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-champagne-300 bg-gradient-to-r from-champagne-100/60 via-white to-blush-50/60 p-5 flex items-start gap-3.5 dark:border-[#463834] dark:from-[#2B2320] dark:via-[#231C1A] dark:to-[#281B1E]">
        {gatewayReady ? (
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
        ) : (
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-champagne-700" />
        )}
        <div className="space-y-1 text-xs leading-relaxed text-espresso-700">
          <p className="font-semibold text-sm text-espresso-900">
            {gatewayReady ? t('payment.noticeTitle') : t('payment.notConfiguredTitle')}
          </p>
          <p>
            {gatewayReady ? t('payment.noticeDesc') : t('payment.notConfiguredDesc')}
          </p>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-4">
          <div className="card-boutique p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-espresso-900">
                {t('payment.upcomingTitle')}
              </h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium ${
                  gatewayReady
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'bg-ivory-100 text-espresso-500'
                }`}
              >
                {gatewayReady ? t('payment.active') : t('payment.inactive')}
              </span>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              {paymentMethods.map((m) => {
                const Icon = m.icon;
                return (
                  <div
                    key={m.name}
                    className="rounded-2xl border border-[#EFE5E0] bg-ivory-50/70 p-4 dark:border-[#382D2A] dark:bg-[#1D1716]"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-blush-400 border border-[#EFE5E0] dark:bg-[#231C1A] dark:border-[#382D2A]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="mt-3 font-serif text-base font-medium text-espresso-900">
                      {m.name}
                    </h3>
                  </div>
                );
              })}
            </div>

            {gatewayReady ? (
              <button
                type="button"
                disabled={!order || order.status !== 'PENDING_PAYMENT' || paying}
                onClick={handlePayWithMidtrans}
                className="btn-primary w-full"
              >
                {paying ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t('payment.openingSnap')}
                  </>
                ) : (
                  <>
                    <CreditCard className="h-4 w-4" />
                    {t('payment.payNow')}
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                disabled
                className="btn-primary w-full cursor-not-allowed opacity-50"
              >
                <Lock className="h-4 w-4" />
                {t('payment.btnUnavailable')}
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="card-boutique p-6 space-y-5">
            <h2 className="font-serif text-xl font-semibold text-espresso-900">
              {t('payment.summaryTitle')}
            </h2>

            {!user ? (
              <div className="rounded-xl bg-ivory-50 p-4 text-xs text-espresso-500 space-y-3">
                <p>{t('payment.signInPrompt')}</p>
                <Link href="/login" className="btn-primary w-full text-xs">
                  {t('nav.signIn')}
                </Link>
              </div>
            ) : loading ? (
              <p className="text-xs text-espresso-500">{t('common.loading')}</p>
            ) : !order ? (
              <div className="rounded-xl bg-ivory-50 p-4 text-xs text-espresso-500 space-y-3">
                <p>{t('payment.noPending')}</p>
                <Link href="/catalog" className="btn-secondary w-full text-xs">
                  {t('vto.browseBtn')}
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {pendingOrders.length > 1 && (
                  <select
                    value={order.id}
                    onChange={(e) => {
                      const found = pendingOrders.find((o) => o.id === e.target.value);
                      if (found) setOrder(found);
                    }}
                    className="input-boutique text-xs"
                  >
                    {pendingOrders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.orderNumber} — {formatIDR(o.totalAmount)}
                      </option>
                    ))}
                  </select>
                )}

                <div className="flex items-center justify-between text-xs border-b border-[#EFE5E0] pb-3">
                  <div>
                    <p className="font-semibold text-espresso-900">{order.orderNumber}</p>
                    <p className="text-espresso-500">
                      {t('payment.reservedUntil')} {formatDateTime(order.reservationExpiresAt)}
                    </p>
                  </div>
                  <span className="rounded-full bg-champagne-100 px-2.5 py-0.5 text-[11px] font-semibold text-champagne-700">
                    {order.status.replace('_', ' ')}
                  </span>
                </div>

                <div className="space-y-2.5 text-xs">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex justify-between gap-2">
                      <div>
                        <p className="font-medium text-espresso-900">
                          {item.productNameSnapshot}
                        </p>
                        <p className="text-espresso-500">
                          {item.variantSizeSnapshot} / {item.variantColorSnapshot} ×{' '}
                          {item.quantity}
                        </p>
                      </div>
                      <span className="font-medium text-espresso-900">
                        {formatIDR(item.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="border-t border-[#EFE5E0] pt-3 space-y-1.5 text-xs">
                  <div className="flex justify-between text-espresso-700">
                    <span>Subtotal</span>
                    <span>{formatIDR(order.subtotal)}</span>
                  </div>
                  {Number(order.discountAmount) > 0 && (
                    <div className="flex justify-between text-blush-500">
                      <span>{t('cart.discount')}</span>
                      <span>-{formatIDR(order.discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t border-[#EFE5E0] text-sm font-semibold text-espresso-900">
                    <span>{t('payment.totalAmount')}</span>
                    <span>{formatIDR(order.totalAmount)}</span>
                  </div>
                </div>
              </div>
            )}

            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary w-full text-xs"
            >
              <MessageCircle className="h-4 w-4 text-blush-400" />
              {t('payment.askWhatsapp')}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PaymentPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Loading...</div>}>
      <PaymentContent />
    </Suspense>
  );
}
