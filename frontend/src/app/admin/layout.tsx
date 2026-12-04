'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  ShoppingBag,
  FolderTree,
  Boxes,
  ClipboardList,
  Users,
  Ticket,
  MessageSquareQuote,
  BarChart3,
  Settings,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();

  const adminNav = [
    { href: '/admin', label: t('admin.overview'), icon: LayoutDashboard },
    { href: '/admin/products', label: t('admin.products'), icon: ShoppingBag },
    { href: '/admin/categories', label: t('admin.categories'), icon: FolderTree },
    { href: '/admin/inventory', label: t('admin.inventory'), icon: Boxes },
    { href: '/admin/orders', label: t('admin.orders'), icon: ClipboardList },
    { href: '/admin/customers', label: t('admin.customers'), icon: Users },
    { href: '/admin/vouchers', label: t('admin.vouchers'), icon: Ticket },
    { href: '/admin/reviews', label: t('admin.reviews'), icon: MessageSquareQuote },
    { href: '/admin/reports', label: t('admin.reports'), icon: BarChart3 },
    { href: '/admin/settings', label: t('admin.settings'), icon: Settings },
  ];

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-espresso-500">
        {t('common.loading')}
      </div>
    );
  }

  if (!user || user.role !== 'ADMIN') {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
        <p className="text-xs font-semibold uppercase tracking-widest text-blush-500">
          403 Forbidden
        </p>
        <h1 className="font-serif text-3xl font-semibold text-espresso-900">
          {t('admin.forbiddenTitle')}
        </h1>
        <p className="text-sm text-espresso-500">{t('admin.forbiddenDesc')}</p>
        <Link href="/" className="btn-primary inline-flex text-xs">
          {t('admin.returnStore')}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid gap-6 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <div className="card-boutique p-4 space-y-1">
            <div className="px-3 py-3 border-b border-[#EFE5E0] mb-2">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-champagne-700">
                BUTIK PUTRI
              </p>
              <p className="font-serif text-lg font-semibold text-espresso-900">
                {t('admin.suite')}
              </p>
            </div>
            <div className="flex flex-wrap gap-1 lg:flex-col">
              {adminNav.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === '/admin'
                    ? pathname === '/admin'
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-blush-50 text-blush-600'
                        : 'text-espresso-700 hover:bg-ivory-100'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </aside>
        <section className="lg:col-span-9 min-w-0">{children}</section>
      </div>
    </div>
  );
}
