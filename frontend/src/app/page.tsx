'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Sparkles,
  Heart,
  Truck,
  MessageCircle,
  ShieldCheck,
  Star,
  Instagram,
} from 'lucide-react';
import { ApiResponse, PaginatedResponse, apiFetch } from '@/lib/api';
import { Category, Product, ReviewItem } from '@/types';
import { ProductCard } from '@/components/ProductCard';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { buildWhatsAppUrl } from '@/lib/format';

export default function HomePage() {
  const { user, settings } = useAuth();
  const { t } = useLanguage();
  const [categories, setCategories] = useState<Category[]>([]);
  const [featured, setFeatured] = useState<Product[]>([]);
  const [newArrivals, setNewArrivals] = useState<Product[]>([]);
  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const [catRes, featRes, newRes, popRes, revRes] = await Promise.allSettled([
        apiFetch<ApiResponse<Category[]>>('/categories'),
        apiFetch<PaginatedResponse<Product>>('/products?featured=true&limit=4'),
        apiFetch<PaginatedResponse<Product>>('/products?newArrival=true&limit=4&sort=newest'),
        apiFetch<PaginatedResponse<Product>>('/products?sort=popular&limit=4'),
        apiFetch<ApiResponse<ReviewItem[]>>('/reviews/public/featured'),
      ]);

      if (catRes.status === 'fulfilled') setCategories(catRes.value.data);
      if (featRes.status === 'fulfilled') setFeatured(featRes.value.data);
      if (newRes.status === 'fulfilled') setNewArrivals(newRes.value.data);
      if (popRes.status === 'fulfilled') setBestSellers(popRes.value.data);
      if (revRes.status === 'fulfilled') setReviews(revRes.value.data);
    }
    load();
  }, []);

  const handleWishlist = async (productId: string) => {
    if (!user) {
      setToast(t('home.wishlistLoginNotice'));
      setTimeout(() => setToast(null), 3000);
      return;
    }
    try {
      await apiFetch('/wishlist', {
        method: 'POST',
        body: JSON.stringify({ productId }),
      });
      setToast(t('home.wishlistAdded'));
    } catch {
      setToast(t('home.wishlistError'));
    }
    setTimeout(() => setToast(null), 3000);
  };

  const whatsapp =
    settings?.whatsappNumber || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '6281234567890';
  const waSupport = buildWhatsAppUrl(
    whatsapp,
    'Halo BUTIK PUTRI, saya ingin berkonsultasi mengenai pilihan busana.'
  );

  return (
    <div>
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 rounded-full bg-espresso-900 px-5 py-3 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-ivory-50 via-ivory-100 to-blush-50 dark:from-[#161211] dark:via-[#1D1716] dark:to-[#281B1E]">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
          <div className="lg:col-span-6 space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-champagne-300 bg-white/80 px-4 py-1.5 text-xs font-medium tracking-wide text-champagne-700 dark:border-[#463834] dark:bg-[#231C1A]/90">
              <Sparkles className="h-3.5 w-3.5 text-blush-400" />
              {t('home.badge')}
            </span>

            <h1 className="font-serif text-4xl font-semibold leading-[1.15] text-espresso-900 sm:text-5xl lg:text-6xl">
              {t('home.heroTitlePre')}{' '}
              <span className="text-blush-400 italic">{t('home.heroTitleAccent1')}</span>
              {t('home.heroTitleMid')}{' '}
              <span className="text-blush-400">{t('home.heroTitleAccent2')}</span>.
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-espresso-500">
              {t('home.heroDesc')}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link href="/catalog" className="btn-primary">
                {t('home.exploreBtn')}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href={waSupport}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary"
              >
                <MessageCircle className="h-4 w-4 text-blush-400" />
                {t('home.conciergeBtn')}
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative mx-auto max-w-lg">
              <div className="aspect-[4/5] overflow-hidden rounded-[2rem] border border-white bg-white p-2.5 shadow-boutique dark:border-[#382D2A] dark:bg-[#231C1A]">
                <img
                  src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1000&q=85"
                  alt="BUTIK PUTRI Signature Collection"
                  className="h-full w-full rounded-[1.5rem] object-cover"
                />
              </div>
              <div className="absolute -bottom-5 -left-4 hidden rounded-2xl border border-[#EFE5E0] bg-white/95 p-4 shadow-boutique backdrop-blur-sm sm:block dark:border-[#382D2A] dark:bg-[#231C1A]/95">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-champagne-700">
                  {t('home.newSeason')}
                </p>
                <p className="mt-0.5 font-serif text-lg font-medium text-espresso-900">
                  {t('home.ivoryBlushEdit')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Boutique Highlights */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-4 rounded-2xl border border-[#EFE5E0] bg-white p-6 shadow-boutique sm:grid-cols-2 lg:grid-cols-4 dark:border-[#382D2A] dark:bg-[#231C1A]">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blush-50 text-blush-400">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-espresso-900">{t('home.h1Title')}</h3>
              <p className="mt-0.5 text-xs text-espresso-500">{t('home.h1Desc')}</p>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blush-50 text-blush-400">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-espresso-900">{t('home.h2Title')}</h3>
              <p className="mt-0.5 text-xs text-espresso-500">{t('home.h2Desc')}</p>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blush-50 text-blush-400">
              <Heart className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-espresso-900">{t('home.h3Title')}</h3>
              <p className="mt-0.5 text-xs text-espresso-500">{t('home.h3Desc')}</p>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blush-50 text-blush-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-espresso-900">{t('home.h4Title')}</h3>
              <p className="mt-0.5 text-xs text-espresso-500">{t('home.h4Desc')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Product Categories */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
                {t('home.curatedWardrobe')}
              </p>
              <h2 className="mt-1 font-serif text-3xl font-semibold text-espresso-900">
                {t('home.shopByCategory')}
              </h2>
            </div>
            <Link href="/catalog" className="text-sm font-medium text-blush-500 hover:underline">
              {t('home.viewAll')}
            </Link>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/catalog?category=${cat.slug}`}
                className="card-boutique group overflow-hidden hover:shadow-boutique-hover"
              >
                <div className="aspect-[4/3] overflow-hidden bg-ivory-100">
                  <img
                    src={
                      cat.imageUrl ||
                      'https://images.unsplash.com/photo-1551163943-3f6a855d1153?auto=format&fit=crop&w=800&q=80'
                    }
                    alt={cat.name}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-4">
                  <h3 className="font-serif text-lg font-medium text-espresso-900 group-hover:text-blush-500">
                    {cat.name}
                  </h3>
                  <p className="mt-1 text-xs text-espresso-500 line-clamp-2">
                    {cat.description}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Featured Collections */}
      {featured.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
                {t('home.editorsPick')}
              </p>
              <h2 className="mt-1 font-serif text-3xl font-semibold text-espresso-900">
                {t('home.featuredCollections')}
              </h2>
            </div>
            <Link
              href="/catalog?featured=true"
              className="text-sm font-medium text-blush-500 hover:underline"
            >
              {t('home.exploreFeatured')}
            </Link>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((product) => (
              <ProductCard key={product.id} product={product} onWishlist={handleWishlist} />
            ))}
          </div>
        </section>
      )}

      {/* Promotional Voucher Banner */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl border border-blush-100 bg-gradient-to-r from-blush-50 via-white to-champagne-100 p-8 sm:p-12 dark:border-[#382D2A] dark:from-[#281B1E] dark:via-[#231C1A] dark:to-[#2B2320]">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl">
              <span className="inline-block rounded-full bg-white px-3.5 py-1 text-xs font-semibold text-blush-500 shadow-sm dark:bg-[#1D1716]">
                {t('home.privilegeBadge')}
              </span>
              <h2 className="mt-3 font-serif text-2xl font-semibold text-espresso-900 sm:text-3xl">
                {t('home.promoTitle')}
              </h2>
              <p className="mt-2 text-sm text-espresso-500">
                {t('home.promoDescPre')}{' '}
                <span className="rounded-md bg-white px-2 py-0.5 font-mono font-semibold text-blush-600 dark:bg-[#1D1716]">
                  PUTRIWELCOME
                </span>{' '}
                {t('home.promoDescPost')}
              </p>
            </div>
            <Link href="/catalog" className="btn-primary shrink-0">
              {t('home.shopNewArrivals')}
            </Link>
          </div>
        </div>
      </section>

      {/* New Arrivals */}
      {newArrivals.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
                {t('home.justLanded')}
              </p>
              <h2 className="mt-1 font-serif text-3xl font-semibold text-espresso-900">
                {t('home.newArrivals')}
              </h2>
            </div>
            <Link
              href="/catalog?sort=newest"
              className="text-sm font-medium text-blush-500 hover:underline"
            >
              {t('home.seeAllNew')}
            </Link>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {newArrivals.map((product) => (
              <ProductCard key={product.id} product={product} onWishlist={handleWishlist} />
            ))}
          </div>
        </section>
      )}

      {/* Best Sellers */}
      {bestSellers.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
                {t('home.mostLoved')}
              </p>
              <h2 className="mt-1 font-serif text-3xl font-semibold text-espresso-900">
                {t('home.bestSellers')}
              </h2>
            </div>
            <Link
              href="/catalog?sort=popular"
              className="text-sm font-medium text-blush-500 hover:underline"
            >
              {t('home.viewPopular')}
            </Link>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {bestSellers.map((product) => (
              <ProductCard key={product.id} product={product} onWishlist={handleWishlist} />
            ))}
          </div>
        </section>
      )}

      {/* Brand Introduction */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 rounded-3xl border border-[#EFE5E0] bg-white p-8 shadow-boutique lg:grid-cols-2 lg:p-12 dark:border-[#382D2A] dark:bg-[#231C1A]">
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
              {t('home.ourPhilosophy')}
            </p>
            <h2 className="font-serif text-3xl font-semibold text-espresso-900">
              {t('home.philosophyTitle')}
            </h2>
            <p className="text-sm leading-relaxed text-espresso-500">
              {t('home.philosophyDesc')}
            </p>
            <div className="pt-2">
              <Link href="/about" className="btn-secondary">
                {t('home.readStory')}
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <img
              src="https://images.unsplash.com/photo-1483985988635-76728e1935b8?auto=format&fit=crop&w=700&q=80"
              alt="Butik Putri Atelier"
              className="aspect-[3/4] w-full rounded-2xl object-cover"
            />
            <img
              src="https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=700&q=80"
              alt="Butik Putri Editorial"
              className="mt-6 aspect-[3/4] w-full rounded-2xl object-cover"
            />
          </div>
        </div>
      </section>

      {/* Customer Reviews */}
      {reviews.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
              {t('home.clientNotes')}
            </p>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-espresso-900">
              {t('home.lovedByPatrons')}
            </h2>
          </div>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {reviews.slice(0, 3).map((rev) => (
              <div key={rev.id} className="card-boutique p-6">
                <div className="flex items-center gap-1 text-champagne-500">
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star key={idx} className="h-4 w-4 fill-champagne-500" />
                  ))}
                </div>
                <p className="mt-4 text-sm italic leading-relaxed text-espresso-700">
                  &ldquo;{rev.comment}&rdquo;
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-[#EFE5E0] pt-3 text-xs">
                  <span className="font-semibold text-espresso-900">
                    {rev.user?.profile?.fullName || t('home.verifiedPatron')}
                  </span>
                  {rev.product && (
                    <Link
                      href={`/products/${rev.product.slug}`}
                      className="text-blush-500 hover:underline"
                    >
                      {rev.product.name}
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Social & WhatsApp CTA */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#EFE5E0] bg-white px-6 py-6 sm:flex-row dark:border-[#382D2A] dark:bg-[#231C1A]">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blush-50 text-blush-400">
              <Instagram className="h-5 w-5" />
            </div>
            <div>
              <p className="font-serif text-lg font-medium text-espresso-900">
                {t('home.followIg')}
              </p>
              <p className="text-xs text-espresso-500">{t('home.followDesc')}</p>
            </div>
          </div>
          <a
            href={waSupport}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary text-xs"
          >
            <MessageCircle className="h-4 w-4" />
            {t('home.chatStylist')}
          </a>
        </div>
      </section>
    </div>
  );
}
