'use client';

import React from 'react';
import Link from 'next/link';
import { MessageCircle, Instagram, Mail, MapPin } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { buildWhatsAppUrl } from '@/lib/format';

export function Footer() {
  const { settings } = useAuth();
  const { t } = useLanguage();
  const whatsapp =
    settings?.whatsappNumber || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '6281234567890';
  const waUrl = buildWhatsAppUrl(
    whatsapp,
    'Halo BUTIK PUTRI, saya ingin bertanya mengenai koleksi yang tersedia.'
  );

  return (
    <footer className="mt-20 border-t border-[#EFE5E0] bg-white dark:border-[#382D2A] dark:bg-[#1D1716]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-1">
            <h3 className="font-serif text-2xl font-semibold text-espresso-900">
              {settings?.storeName || 'BUTIK PUTRI'}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-espresso-500">
              {t('footer.tagline')}
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
              {t('footer.boutique')}
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-espresso-700">
              <li>
                <Link href="/catalog" className="hover:text-blush-500">
                  {t('footer.allCollections')}
                </Link>
              </li>
              <li>
                <Link href="/catalog?newArrival=true" className="hover:text-blush-500">
                  {t('footer.newArrivals')}
                </Link>
              </li>
              <li>
                <Link href="/virtual-try-on" className="hover:text-blush-500">
                  {t('footer.vtoComingSoon')}
                </Link>
              </li>
              <li>
                <Link href="/payment" className="hover:text-blush-500">
                  {t('footer.paymentInfo')}
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-blush-500">
                  {t('footer.aboutUs')}
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-blush-500">
                  {t('footer.faqCare')}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
              {t('footer.clientServices')}
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-espresso-700">
              <li>
                <Link href="/dashboard" className="hover:text-blush-500">
                  {t('footer.myAccount')}
                </Link>
              </li>
              <li>
                <Link href="/dashboard/orders" className="hover:text-blush-500">
                  {t('footer.orderHistory')}
                </Link>
              </li>
              <li>
                <Link href="/dashboard/wishlist" className="hover:text-blush-500">
                  {t('footer.savedWishlist')}
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-blush-500">
                  {t('footer.contactBoutique')}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
              {t('footer.connectWithUs')}
            </h4>
            <ul className="mt-4 space-y-3 text-sm text-espresso-700">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blush-400" />
                <span>
                  {settings?.storeAddress || 'Jl. Kemang Raya No. 48, Jakarta Selatan'}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-blush-400" />
                <span>{settings?.contactEmail || 'hello@butikputri.com'}</span>
              </li>
              <li>
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-blush-50 px-4 py-2 text-xs font-semibold text-blush-600 transition-colors hover:bg-blush-100"
                >
                  <MessageCircle className="h-4 w-4" />
                  {t('footer.whatsappConcierge')}
                </a>
              </li>
              {settings?.instagramUrl && (
                <li>
                  <a
                    href={settings.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-xs font-medium text-espresso-700 hover:text-blush-500"
                  >
                    <Instagram className="h-4 w-4 text-blush-400" />
                    @butikputri.id
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-[#EFE5E0] pt-6 text-xs text-espresso-500 sm:flex-row">
          <p>
            &copy; {new Date().getFullYear()} BUTIK PUTRI. {t('footer.rights')}
          </p>
          <p>{t('footer.crafted')}</p>
        </div>
      </div>
    </footer>
  );
}
