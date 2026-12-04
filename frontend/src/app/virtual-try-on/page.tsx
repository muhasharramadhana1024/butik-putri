'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Sparkles, ShieldCheck, Layers, Wand2, ArrowRight } from 'lucide-react';
import { PaginatedResponse, apiFetch } from '@/lib/api';
import { Product } from '@/types';
import { formatIDR } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { VirtualTryOnModal } from '@/components/VirtualTryOnModal';

function VirtualTryOnContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const { t, locale } = useLanguage();

  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    apiFetch<PaginatedResponse<Product>>('/products?limit=12')
      .then((res) => {
        setProducts(res.data);
        const paramSlug = searchParams.get('product');
        if (paramSlug) {
          const found = res.data.find((p) => p.slug === paramSlug || p.id === paramSlug);
          if (found) {
            setSelectedProduct(found);
            if (user) setModalOpen(true);
          }
        }
      })
      .catch(() => {});
  }, [searchParams, user]);

  const handleTryProduct = (product: Product) => {
    if (!user) {
      router.push('/login');
      return;
    }
    setSelectedProduct(product);
    setModalOpen(true);
  };

  const previewSteps =
    locale === 'id'
      ? [
          {
            step: '01',
            title: 'Pilih Busana Butik',
            desc: 'Pilih gaun, blus, atau blazer dari koleksi kami di bawah ini atau dari halaman detail produk.',
            icon: Layers,
          },
          {
            step: '02',
            title: 'Unggah atau Ambil Foto',
            desc: 'Gunakan foto dari perangkat Anda atau ambil foto langsung menggunakan kamera browser.',
            icon: Wand2,
          },
          {
            step: '03',
            title: 'Lihat Pratinjau AI',
            desc: 'Google Gemini AI memadukan busana secara alami dan sementara tanpa menyimpan foto Anda.',
            icon: Sparkles,
          },
        ]
      : [
          {
            step: '01',
            title: 'Choose a Boutique Piece',
            desc: 'Select any dress, blouse, or blazer below or launch directly from a product detail page.',
            icon: Layers,
          },
          {
            step: '02',
            title: 'Upload or Capture Photo',
            desc: 'Upload a personal photo from your device or capture a still photo using your camera.',
            icon: Wand2,
          },
          {
            step: '03',
            title: 'Preview with Gemini AI',
            desc: 'Google Gemini AI renders a realistic preview temporarily without storing your personal photo.',
            icon: Sparkles,
          },
        ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-12">
      <div className="overflow-hidden rounded-3xl border border-[#EFE5E0] bg-gradient-to-br from-ivory-50 via-white to-blush-50 p-8 sm:p-12 shadow-boutique dark:border-[#382D2A] dark:from-[#1D1716] dark:via-[#231C1A] dark:to-[#281B1E]">
        <div className="max-w-3xl space-y-5">
          <span className="inline-flex items-center gap-2 rounded-full border border-champagne-300 bg-white px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-champagne-700 dark:border-[#463834] dark:bg-[#1D1716]">
            <Sparkles className="h-3.5 w-3.5 text-blush-400" />
            {t('vto.badge')}
          </span>

          <h1 className="font-serif text-4xl font-semibold leading-tight text-espresso-900 sm:text-5xl">
            {t('vto.titlePre')}{' '}
            <span className="text-blush-400 italic">{t('vto.titleAccent')}</span>{' '}
            {t('vto.titlePost')}
          </h1>

          <p className="text-sm leading-relaxed text-espresso-500">{t('vto.subtitle')}</p>

          <div className="rounded-2xl border border-dashed border-champagne-300 bg-white/80 p-4 flex items-start gap-3 text-xs text-espresso-700 dark:border-[#463834] dark:bg-[#1D1716]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-blush-400 mt-0.5" />
            <span>{t('vto.statusNotice')}</span>
          </div>

          <Link href="/catalog" className="btn-secondary inline-flex text-xs">
            {t('vto.browseBtn')}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Product Picker for VTO */}
      <section className="space-y-6">
        <h2 className="font-serif text-3xl font-semibold text-espresso-900">
          {t('vto.selectProductTitle')}
        </h2>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((product) => (
            <div key={product.id} className="card-boutique overflow-hidden flex flex-col">
              <Link href={`/products/${product.slug}`} className="aspect-[3/4] bg-ivory-100">
                <img
                  src={
                    product.images?.[0]?.imageUrl ||
                    'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=600&q=80'
                  }
                  alt={product.name}
                  className="h-full w-full object-cover"
                />
              </Link>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="font-serif text-base font-medium text-espresso-900 line-clamp-1">
                    {product.name}
                  </h3>
                  <p className="mt-1 text-xs font-semibold text-blush-500">
                    {formatIDR(product.discountPrice ?? product.regularPrice)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleTryProduct(product)}
                  className="btn-primary w-full py-2 text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {t('vto.tryProductBtn')}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Steps */}
      <section className="space-y-6">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
            {t('vto.futureTitle')}
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-espresso-900">
            {t('vto.howItWorks')}
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {previewSteps.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="card-boutique p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blush-50 text-blush-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-serif text-lg font-semibold text-champagne-500">
                    {item.step}
                  </span>
                </div>
                <h3 className="font-serif text-lg font-medium text-espresso-900">
                  {item.title}
                </h3>
                <p className="text-xs leading-relaxed text-espresso-500">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {selectedProduct && (
        <VirtualTryOnModal
          product={selectedProduct}
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}

export default function VirtualTryOnPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Loading...</div>}>
      <VirtualTryOnContent />
    </Suspense>
  );
}
