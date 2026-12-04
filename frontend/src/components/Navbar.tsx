'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Heart,
  Menu,
  ShoppingBag,
  User,
  X,
  LayoutDashboard,
  LogOut,
  Bell,
  Sun,
  Moon,
  Globe,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';

export function Navbar() {
  const pathname = usePathname();
  const { user, settings, logout } = useAuth();
  const { theme, mounted, toggleTheme } = useTheme();
  const { locale, setLocale, t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);

  const brandName = settings?.storeName || 'BUTIK PUTRI';

  const navLinks = [
    { href: '/', label: t('nav.home') },
    { href: '/catalog', label: t('nav.collections') },
    { href: '/virtual-try-on', label: t('nav.virtualTryOn') },
    { href: '/about', label: t('nav.about') },
    { href: '/faq', label: t('nav.faq') },
    { href: '/contact', label: t('nav.contact') },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#EFE5E0] bg-ivory-50/90 backdrop-blur-md dark:border-[#382D2A] dark:bg-[#1D1716]/90">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5 group shrink-0">
          <span className="font-serif text-xl sm:text-2xl font-semibold tracking-tight text-espresso-900">
            {brandName}
          </span>
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-blush-50 text-blush-400 transition-transform group-hover:scale-110">
            <Heart className="h-3.5 w-3.5 fill-blush-400/20" />
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-5 lg:gap-7 md:flex">
          {navLinks.map((link) => {
            const active =
              link.href === '/'
                ? pathname === '/'
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'text-blush-500'
                    : 'text-espresso-700 hover:text-blush-500'
                }`}
              >
                {link.label}
                {active && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-blush-400" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls: Language | Theme | Account | Cart */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {/* Language Selector */}
          <div
            className="hidden sm:inline-flex items-center rounded-full border border-[#EFE5E0] bg-white p-0.5 text-[11px] font-semibold dark:border-[#382D2A] dark:bg-[#231C1A]"
            role="group"
            aria-label={t('nav.language')}
          >
            <button
              type="button"
              onClick={() => setLocale('id')}
              className={`rounded-full px-2.5 py-1 transition-colors ${
                locale === 'id'
                  ? 'bg-blush-400 text-white'
                  : 'text-espresso-700 hover:text-blush-500'
              }`}
              title="Bahasa Indonesia"
            >
              🇮🇩 ID
            </button>
            <button
              type="button"
              onClick={() => setLocale('en')}
              className={`rounded-full px-2.5 py-1 transition-colors ${
                locale === 'en'
                  ? 'bg-blush-400 text-white'
                  : 'text-espresso-700 hover:text-blush-500'
              }`}
              title="English"
            >
              🇬🇧 EN
            </button>
          </div>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? t('nav.lightMode') : t('nav.darkMode')}
            title={theme === 'dark' ? t('nav.lightMode') : t('nav.darkMode')}
            className="rounded-full border border-[#EFE5E0] bg-white p-2 text-espresso-700 transition-colors hover:border-blush-400 hover:text-blush-500 dark:border-[#382D2A] dark:bg-[#231C1A]"
          >
            {mounted && theme === 'dark' ? (
              <Sun className="h-4 w-4 text-champagne-500" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          {user && (
            <>
              <Link
                href="/dashboard/notifications"
                aria-label={t('nav.notifications')}
                className="rounded-full p-2 text-espresso-700 transition-colors hover:bg-blush-50 hover:text-blush-500"
              >
                <Bell className="h-5 w-5" />
              </Link>
              <Link
                href="/dashboard/wishlist"
                aria-label={t('nav.wishlist')}
                className="hidden sm:inline-flex rounded-full p-2 text-espresso-700 transition-colors hover:bg-blush-50 hover:text-blush-500"
              >
                <Heart className="h-5 w-5" />
              </Link>
              <Link
                href="/cart"
                aria-label={t('nav.cart')}
                className="rounded-full p-2 text-espresso-700 transition-colors hover:bg-blush-50 hover:text-blush-500"
              >
                <ShoppingBag className="h-5 w-5" />
              </Link>
            </>
          )}

          {!user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href="/login"
                className="rounded-full px-3.5 py-2 text-xs font-medium text-espresso-700 hover:text-blush-500"
              >
                {t('nav.signIn')}
              </Link>
              <Link href="/register" className="btn-primary px-4 py-2 text-xs">
                {t('nav.register')}
              </Link>
            </div>
          ) : (
            <div className="hidden items-center gap-1.5 sm:flex">
              <Link
                href={user.role === 'ADMIN' ? '/admin' : '/dashboard'}
                className="inline-flex items-center gap-2 rounded-full border border-[#EFE5E0] bg-white px-3.5 py-1.5 text-xs font-medium text-espresso-900 hover:border-blush-400 hover:text-blush-500 dark:border-[#382D2A] dark:bg-[#231C1A]"
              >
                {user.role === 'ADMIN' ? (
                  <LayoutDashboard className="h-3.5 w-3.5 text-blush-400" />
                ) : (
                  <User className="h-3.5 w-3.5 text-blush-400" />
                )}
                <span>
                  {user.role === 'ADMIN' ? t('nav.admin') : user.fullName.split(' ')[0]}
                </span>
              </Link>
              <button
                onClick={logout}
                aria-label={t('nav.logout')}
                className="rounded-full p-2 text-espresso-500 hover:bg-blush-50 hover:text-blush-500"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}

          <button
            onClick={() => setMobileOpen((prev) => !prev)}
            className="rounded-full p-2 text-espresso-700 hover:bg-ivory-200 md:hidden"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#EFE5E0] bg-white px-4 py-4 md:hidden dark:border-[#382D2A] dark:bg-[#1D1716]">
          <div className="flex flex-col gap-2.5">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2 text-sm font-medium text-espresso-700 hover:bg-blush-50 hover:text-blush-500"
              >
                {link.label}
              </Link>
            ))}

            {/* Mobile Language & Theme Switcher */}
            <div className="flex items-center justify-between rounded-xl border border-[#EFE5E0] bg-ivory-50 px-3 py-2.5 dark:border-[#382D2A] dark:bg-[#231C1A]">
              <div className="flex items-center gap-2 text-xs font-medium text-espresso-700">
                <Globe className="h-4 w-4 text-blush-400" />
                <span>{t('nav.language')}</span>
              </div>
              <div className="inline-flex rounded-full border border-[#EFE5E0] bg-white p-0.5 text-[11px] font-semibold dark:border-[#382D2A] dark:bg-[#1D1716]">
                <button
                  type="button"
                  onClick={() => setLocale('id')}
                  className={`rounded-full px-2.5 py-1 ${
                    locale === 'id' ? 'bg-blush-400 text-white' : 'text-espresso-700'
                  }`}
                >
                  🇮🇩 ID
                </button>
                <button
                  type="button"
                  onClick={() => setLocale('en')}
                  className={`rounded-full px-2.5 py-1 ${
                    locale === 'en' ? 'bg-blush-400 text-white' : 'text-espresso-700'
                  }`}
                >
                  🇬🇧 EN
                </button>
              </div>
            </div>

            <hr className="border-[#EFE5E0]" />
            {user ? (
              <>
                <Link
                  href={user.role === 'ADMIN' ? '/admin' : '/dashboard'}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2 text-sm font-medium text-espresso-900 hover:bg-blush-50"
                >
                  {user.role === 'ADMIN' ? t('nav.admin') : t('nav.account')}
                </Link>
                <button
                  onClick={() => {
                    logout();
                    setMobileOpen(false);
                  }}
                  className="rounded-xl px-3 py-2 text-left text-sm font-medium text-blush-600 hover:bg-blush-50"
                >
                  {t('nav.logout')}
                </button>
              </>
            ) : (
              <div className="flex gap-2 pt-1">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="btn-secondary flex-1 py-2 text-center text-xs"
                >
                  {t('nav.signIn')}
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="btn-primary flex-1 py-2 text-center text-xs"
                >
                  {t('nav.register')}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
