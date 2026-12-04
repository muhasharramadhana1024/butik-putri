'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Heart,
  ShoppingBag,
  Sparkles,
  MessageCircle,
  Star,
  Check,
  Lock,
  Minus,
  Plus,
} from 'lucide-react';
import { ApiResponse, apiFetch } from '@/lib/api';
import { Product } from '@/types';
import { buildWhatsAppUrl, formatDate, formatIDR } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { ProductCard } from '@/components/ProductCard';
import { VirtualTryOnModal } from '@/components/VirtualTryOnModal';

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { user, settings } = useAuth();
  const { t } = useLanguage();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [vtoOpen, setVtoOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await apiFetch<ApiResponse<Product>>(`/products/${slug}`);
        setProduct(res.data);
        const firstAvailable = res.data.variants.find(
          (v) => (v.availableStock ?? v.stock - v.reservedStock) > 0
        );
        if (firstAvailable) {
          setSelectedSize(firstAvailable.size);
          setSelectedColor(firstAvailable.color);
        } else if (res.data.variants[0]) {
          setSelectedSize(res.data.variants[0].size);
          setSelectedColor(res.data.variants[0].color);
        }
      } catch {
        setProduct(null);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [slug]);

  const sizes = useMemo(() => {
    if (!product) return [];
    return Array.from(new Set(product.variants.map((v) => v.size)));
  }, [product]);

  const colors = useMemo(() => {
    if (!product) return [];
    const seen = new Map<string, string | null>();
    for (const v of product.variants) {
      if (!seen.has(v.color)) seen.set(v.color, v.colorHex);
    }
    return Array.from(seen.entries()).map(([color, colorHex]) => ({ color, colorHex }));
  }, [product]);

  const selectedVariant = useMemo(() => {
    if (!product) return null;
    return (
      product.variants.find(
        (v) => v.size === selectedSize && v.color === selectedColor
      ) || null
    );
  }, [product, selectedSize, selectedColor]);

  const availableStock = selectedVariant
    ? selectedVariant.availableStock ??
      Math.max(0, selectedVariant.stock - selectedVariant.reservedStock)
    : 0;

  const handleAddToCart = async () => {
    if (!user) {
      router.push('/login');
      return;
    }
    if (!selectedVariant || availableStock < 1) {
      setFeedback({ type: 'err', text: 'Please select an available size and color.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      await apiFetch('/cart/items', {
        method: 'POST',
        body: JSON.stringify({
          variantId: selectedVariant.id,
          quantity,
        }),
      });
      setFeedback({ type: 'ok', text: 'Added to your boutique shopping bag.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: (err as Error).message || 'Could not add item to cart.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleWishlist = async () => {
    if (!user) {
      router.push('/login');
      return;
    }
    if (!product) return;
    try {
      await apiFetch('/wishlist', {
        method: 'POST',
        body: JSON.stringify({ productId: product.id }),
      });
      setFeedback({ type: 'ok', text: 'Saved to your wishlist.' });
    } catch {
      setFeedback({ type: 'err', text: 'Failed to save to wishlist.' });
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-espresso-500">
        {t('common.loading')}
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="font-serif text-3xl text-espresso-900">{t('product.notFound')}</h1>
        <p className="mt-2 text-sm text-espresso-500">{t('product.notFoundDesc')}</p>
        <Link href="/catalog" className="btn-primary mt-6">
          {t('product.returnCatalog')}
        </Link>
      </div>
    );
  }

  const images =
    product.images.length > 0
      ? product.images
      : [
          {
            id: 'fallback',
            imageUrl:
              'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=900&q=80',
            altText: product.name,
            isPrimary: true,
            sortOrder: 0,
          },
        ];

  const hasDiscount =
    product.discountPrice !== null &&
    Number(product.discountPrice) < Number(product.regularPrice);

  const whatsapp =
    settings?.whatsappNumber || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '6281234567890';
  const waProductUrl = buildWhatsAppUrl(
    whatsapp,
    `Halo BUTIK PUTRI, saya ingin bertanya tentang produk "${product.name}" (SKU: ${
      selectedVariant?.sku || product.skuPrefix || product.slug
    }).`
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <nav className="mb-6 text-xs text-espresso-500">
        <Link href="/" className="hover:text-blush-500">
          Home
        </Link>{' '}
        /{' '}
        <Link href="/catalog" className="hover:text-blush-500">
          Collections
        </Link>{' '}
        /{' '}
        {product.category && (
          <>
            <Link
              href={`/catalog?category=${product.category.slug}`}
              className="hover:text-blush-500"
            >
              {product.category.name}
            </Link>{' '}
            /{' '}
          </>
        )}
        <span className="text-espresso-900">{product.name}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-12">
        {/* Image Gallery */}
        <div className="lg:col-span-6 space-y-4">
          <div className="aspect-[3/4] overflow-hidden rounded-3xl border border-[#EFE5E0] bg-white p-2 shadow-boutique">
            <img
              src={images[activeImage]?.imageUrl}
              alt={images[activeImage]?.altText || product.name}
              className="h-full w-full rounded-2xl object-cover"
            />
          </div>
          {images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  className={`h-20 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition-all ${
                    activeImage === idx
                      ? 'border-blush-400'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img.imageUrl}
                    alt={img.altText || product.name}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details & Variant Selector */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            {product.category && (
              <p className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
                {product.category.name}
              </p>
            )}
            <h1 className="mt-1 font-serif text-3xl font-semibold text-espresso-900 sm:text-4xl">
              {product.name}
            </h1>

            <div className="mt-3 flex items-baseline gap-3">
              {hasDiscount ? (
                <>
                  <span className="text-2xl font-semibold text-blush-500">
                    {formatIDR(product.discountPrice)}
                  </span>
                  <span className="text-base text-espresso-500 line-through">
                    {formatIDR(product.regularPrice)}
                  </span>
                </>
              ) : (
                <span className="text-2xl font-semibold text-espresso-900">
                  {formatIDR(product.regularPrice)}
                </span>
              )}
            </div>
          </div>

          <p className="text-sm leading-relaxed text-espresso-700">
            {product.description}
          </p>

          {/* Size Selection */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-espresso-900">
                {t('product.selectSize')}
              </span>
              <span className="text-espresso-500">{selectedSize}</span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {sizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => {
                    setSelectedSize(size);
                    setQuantity(1);
                  }}
                  className={`rounded-full border px-4 py-2 text-xs font-medium transition-all ${
                    selectedSize === size
                      ? 'border-blush-400 bg-blush-50 text-blush-600'
                      : 'border-[#E5D8D1] bg-white text-espresso-700 hover:border-blush-400 dark:border-[#463834] dark:bg-[#231C1A]'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          {/* Color Selection */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-espresso-900">
                {t('product.selectColor')}
              </span>
              <span className="text-espresso-500">{selectedColor}</span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2.5">
              {colors.map(({ color, colorHex }) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => {
                    setSelectedColor(color);
                    setQuantity(1);
                  }}
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all ${
                    selectedColor === color
                      ? 'border-blush-400 bg-blush-50 text-blush-600'
                      : 'border-[#E5D8D1] bg-white text-espresso-700 hover:border-blush-400 dark:border-[#463834] dark:bg-[#231C1A]'
                  }`}
                >
                  {colorHex && (
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-black/10"
                      style={{ backgroundColor: colorHex }}
                    />
                  )}
                  {color}
                </button>
              ))}
            </div>
          </div>

          {/* Availability */}
          <div className="rounded-xl border border-[#EFE5E0] bg-white px-4 py-3 text-xs dark:border-[#382D2A] dark:bg-[#231C1A]">
            {!selectedVariant ? (
              <span className="text-blush-600">{t('product.unavailableCombo')}</span>
            ) : availableStock > 0 ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                <Check className="h-4 w-4" />
                {t('product.inStock', { count: availableStock, sku: selectedVariant.sku })}
              </span>
            ) : (
              <span className="font-medium text-blush-600">
                {t('product.outOfStock')}
              </span>
            )}
          </div>

          {/* Quantity & Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center rounded-full border border-[#E5D8D1] bg-white px-2 py-1 dark:border-[#463834] dark:bg-[#231C1A]">
              <button
                type="button"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="rounded-full p-2 text-espresso-700 hover:bg-ivory-100 disabled:opacity-40"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-8 text-center text-sm font-medium">{quantity}</span>
              <button
                type="button"
                disabled={quantity >= availableStock}
                onClick={() => setQuantity((q) => Math.min(availableStock, q + 1))}
                className="rounded-full p-2 text-espresso-700 hover:bg-ivory-100 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              disabled={!selectedVariant || availableStock < 1 || submitting}
              onClick={handleAddToCart}
              className="btn-primary flex-1"
            >
              <ShoppingBag className="h-4 w-4" />
              {submitting ? t('product.adding') : t('product.addToBag')}
            </button>

            <button
              type="button"
              onClick={handleWishlist}
              aria-label="Add to wishlist"
              className="btn-secondary px-4"
            >
              <Heart className="h-4 w-4 text-blush-400" />
            </button>
          </div>

          {feedback && (
            <div
              className={`rounded-xl px-4 py-3 text-xs font-medium ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-blush-50 text-blush-600 border border-blush-200'
              }`}
            >
              {feedback.text}{' '}
              {feedback.type === 'ok' && (
                <Link href="/cart" className="underline ml-1">
                  View Bag
                </Link>
              )}
            </div>
          )}

          {/* WhatsApp Product Inquiry */}
          <a
            href={waProductUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-2xl border border-[#EFE5E0] bg-white px-4 py-3 text-xs font-medium text-espresso-700 transition-colors hover:border-blush-400 hover:text-blush-500 dark:border-[#382D2A] dark:bg-[#231C1A]"
          >
            <MessageCircle className="h-4 w-4 text-blush-400" />
            {t('product.askStylist')}
          </a>

          {/* AI Virtual Try-On */}
          <div className="rounded-2xl border border-dashed border-champagne-300 bg-gradient-to-br from-ivory-50 to-blush-50/60 p-5 dark:border-[#463834] dark:from-[#1D1716] dark:to-[#281B1E]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-blush-400 shadow-sm dark:bg-[#231C1A]">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-serif text-base font-semibold text-espresso-900">
                    {t('product.vtoTitle')}
                  </h3>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-champagne-700">
                    {t('product.vtoBadge')}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-espresso-500 border border-[#EFE5E0] dark:bg-[#231C1A] dark:border-[#382D2A]">
                <Sparkles className="h-3 w-3 text-blush-400" />
                {t('product.vtoPlanned')}
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-espresso-500">
              {t('product.vtoDesc')}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    setFeedback({ type: 'err', text: t('product.vtoLoginRequired') });
                    router.push('/login');
                    return;
                  }
                  setVtoOpen(true);
                }}
                className="btn-primary px-5 py-2 text-xs"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {t('product.vtoLaunchBtn')}
              </button>
              <Link
                href={`/virtual-try-on?product=${product.slug}`}
                className="text-xs font-medium text-blush-500 hover:underline"
              >
                {t('product.vtoStudioLink')}
              </Link>
            </div>
          </div>

          <VirtualTryOnModal
            product={product}
            isOpen={vtoOpen}
            onClose={() => setVtoOpen(false)}
          />
        </div>
      </div>

      {/* Reviews */}
      <section className="mt-16 border-t border-[#EFE5E0] pt-12">
        <h2 className="font-serif text-2xl font-semibold text-espresso-900">
          Client Reviews ({product.reviewCount ?? product.reviews?.length ?? 0})
        </h2>
        {!product.reviews || product.reviews.length === 0 ? (
          <p className="mt-4 text-sm text-espresso-500">
            No reviews yet. Verified patrons who complete an order may leave a review.
          </p>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {product.reviews.map((rev) => (
              <div key={rev.id} className="card-boutique p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 text-champagne-500">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="h-3.5 w-3.5 fill-champagne-500" />
                    ))}
                  </div>
                  <span className="text-xs text-espresso-500">
                    {formatDate(rev.createdAt)}
                  </span>
                </div>
                <p className="mt-3 text-sm text-espresso-700">{rev.comment}</p>
                <p className="mt-3 text-xs font-semibold text-espresso-900">
                  {rev.user?.profile?.fullName || 'Verified Buyer'}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Related Products */}
      {product.relatedProducts && product.relatedProducts.length > 0 && (
        <section className="mt-16 border-t border-[#EFE5E0] pt-12">
          <h2 className="font-serif text-2xl font-semibold text-espresso-900">
            You May Also Adore
          </h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {product.relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
