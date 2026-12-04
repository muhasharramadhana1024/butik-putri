'use client';

import React from 'react';
import Link from 'next/link';
import { Heart, Sparkles } from 'lucide-react';
import { Product } from '@/types';
import { formatIDR } from '@/lib/format';
import { useLanguage } from '@/context/LanguageContext';

interface ProductCardProps {
  product: Product;
  onWishlist?: (productId: string) => void;
}

export function ProductCard({ product, onWishlist }: ProductCardProps) {
  const { t } = useLanguage();
  const primaryImage =
    product.images?.[0]?.imageUrl ||
    'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=800&q=80';

  const hasDiscount =
    product.discountPrice !== null &&
    Number(product.discountPrice) < Number(product.regularPrice);

  const available =
    product.availableStock ??
    product.variants?.reduce(
      (sum, v) => sum + Math.max(0, v.stock - v.reservedStock),
      0
    ) ??
    0;

  return (
    <div className="card-boutique group overflow-hidden hover:shadow-boutique-hover">
      <div className="relative aspect-[3/4] overflow-hidden bg-ivory-100">
        <Link href={`/products/${product.slug}`} className="block h-full w-full">
          <img
            src={primaryImage}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>

        <div className="absolute left-3 top-3 flex flex-col gap-1.5">
          {product.isNewArrival && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-medium text-espresso-900 shadow-sm dark:bg-[#231C1A]/95">
              <Sparkles className="h-3 w-3 text-champagne-500" />
              {t('product.newBadge')}
            </span>
          )}
          {hasDiscount && (
            <span className="rounded-full bg-blush-400 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm">
              {t('product.offerBadge')}
            </span>
          )}
        </div>

        {onWishlist && (
          <button
            type="button"
            onClick={() => onWishlist(product.id)}
            aria-label={t('nav.wishlist')}
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-blush-400 shadow-sm transition-colors hover:bg-blush-400 hover:text-white dark:bg-[#231C1A]/90"
          >
            <Heart className="h-4 w-4" />
          </button>
        )}

        {available === 0 && (
          <div className="absolute inset-x-0 bottom-0 bg-espresso-900/75 py-1.5 text-center text-xs font-medium text-white backdrop-blur-sm">
            {t('product.soldOut')}
          </div>
        )}
      </div>

      <div className="p-4">
        {product.category && (
          <p className="text-[11px] font-medium uppercase tracking-wider text-champagne-700">
            {product.category.name}
          </p>
        )}
        <Link
          href={`/products/${product.slug}`}
          className="mt-1 block font-serif text-lg font-medium text-espresso-900 transition-colors group-hover:text-blush-500 line-clamp-1"
        >
          {product.name}
        </Link>
        <div className="mt-2 flex items-baseline gap-2">
          {hasDiscount ? (
            <>
              <span className="text-sm font-semibold text-blush-500">
                {formatIDR(product.discountPrice)}
              </span>
              <span className="text-xs text-espresso-500 line-through">
                {formatIDR(product.regularPrice)}
              </span>
            </>
          ) : (
            <span className="text-sm font-semibold text-espresso-900">
              {formatIDR(product.regularPrice)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
