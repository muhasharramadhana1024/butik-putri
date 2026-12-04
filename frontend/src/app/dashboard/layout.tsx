'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Package,
  MapPin,
  Heart,
  Bell,
  User,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';

export default function CustomerDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();

  const items = [
    { href: '/dashboard', label: t('dashboard.overview'), icon: LayoutDashboard },
    { href: '/dashboard/orders', label: t('dashboard.myOrders'), icon: Package },
    { href: '/dashboard/wishlist', label: t('dashboard.wishlist'), icon: Heart },
    { href: '/dashboard/addresses', label: t('dashboard.addresses'), icon: MapPin },
    { href: '/dashboard/notifications', label: t('dashboard.notifications'), icon: Bell },
    { href: '/dashboard/profile', label: t('dashboard.profile'), icon: User },
  ];

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-espresso-500">
        {t('common.loading')}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid gap-8 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <div className="card-boutique p-4 space-y-1.5">
            <div className="px-3 py-3 border-b border-[#EFE5E0] mb-2">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-champagne-700">
                {t('dashboard.atelier')}
              </p>
              <p className="mt-0.5 font-serif text-lg font-semibold text-espresso-900 truncate">
                {user.fullName}
              </p>
              <p className="text-xs text-espresso-500 truncate">{user.email}</p>
            </div>
            {items.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === '/dashboard'
                  ? pathname === '/dashboard'
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-blush-50 text-blush-600'
                      : 'text-espresso-700 hover:bg-ivory-100'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </aside>
        <section className="lg:col-span-9">{children}</section>
      </div>
    </div>
  );
}
