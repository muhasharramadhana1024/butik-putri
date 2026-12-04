'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search, SlidersHorizontal } from 'lucide-react';
import { ApiResponse, PaginatedResponse, apiFetch } from '@/lib/api';
import { Category, Product } from '@/types';
import { ProductCard } from '@/components/ProductCard';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';

function CatalogContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useLanguage();

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [toast, setToast] = useState<string | null>(null);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');

  useEffect(() => {
    apiFetch<ApiResponse<Category[]>>('/categories')
      .then((res) => setCategories(res.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    async function fetchProducts() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set('page', String(page));
        params.set('limit', '12');
        params.set('sort', sort);
        if (search.trim()) params.set('search', search.trim());
        if (category) params.set('category', category);
        if (minPrice) params.set('minPrice', minPrice);
        if (maxPrice) params.set('maxPrice', maxPrice);
        if (searchParams.get('featured') === 'true') params.set('featured', 'true');
        if (searchParams.get('newArrival') === 'true') params.set('newArrival', 'true');

        const res = await apiFetch<PaginatedResponse<Product>>(
          `/products?${params.toString()}`
        );
        setProducts(res.data);
        setTotalPages(res.pagination.totalPages || 1);
      } catch {
        setProducts([]);
      } finally {
        setLoading(false);
      }
    }
    fetchProducts();
  }, [page, search, category, sort, minPrice, maxPrice, searchParams]);

  const handleWishlist = async (productId: string) => {
    if (!user) {
      router.push('/login');
      return;
    }
    try {
      await apiFetch('/wishlist', {
        method: 'POST',
        body: JSON.stringify({ productId }),
      });
      setToast(t('home.wishlistAdded'));
      setTimeout(() => setToast(null), 2500);
    } catch {
      setToast(t('home.wishlistError'));
      setTimeout(() => setToast(null), 2500);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 rounded-full bg-espresso-900 px-5 py-3 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
          BUTIK PUTRI
        </p>
        <h1 className="mt-1 font-serif text-4xl font-semibold text-espresso-900">
          {t('catalog.title')}
        </h1>
        <p className="mt-2 text-sm text-espresso-500">{t('catalog.subtitle')}</p>
      </div>

      {/* Filters bar */}
      <div className="card-boutique mb-8 p-5">
        <div className="grid gap-4 md:grid-cols-5">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-espresso-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder={t('catalog.searchPlaceholder')}
              className="input-boutique pl-10"
            />
          </div>

          <select
            value={category}
            onChange={(e) => {
              setPage(1);
              setCategory(e.target.value);
            }}
            className="input-boutique"
          >
            <option value="">{t('catalog.allCategories')}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <input
              type="number"
              value={minPrice}
              onChange={(e) => {
                setPage(1);
                setMinPrice(e.target.value);
              }}
              placeholder={t('catalog.minPrice')}
              className="input-boutique"
            />
            <input
              type="number"
              value={maxPrice}
              onChange={(e) => {
                setPage(1);
                setMaxPrice(e.target.value);
              }}
              placeholder={t('catalog.maxPrice')}
              className="input-boutique"
            />
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 shrink-0 text-espresso-500" />
            <select
              value={sort}
              onChange={(e) => {
                setPage(1);
                setSort(e.target.value);
              }}
              className="input-boutique"
            >
              <option value="newest">{t('catalog.sortNewest')}</option>
              <option value="popular">{t('catalog.sortPopular')}</option>
              <option value="price_asc">{t('catalog.sortPriceAsc')}</option>
              <option value="price_desc">{t('catalog.sortPriceDesc')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Product grid */}
      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-96 animate-pulse rounded-2xl border border-[#EFE5E0] bg-white dark:border-[#382D2A] dark:bg-[#231C1A]"
            />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="card-boutique py-16 text-center">
          <p className="font-serif text-xl text-espresso-900">
            {t('catalog.emptyTitle')}
          </p>
          <p className="mt-2 text-sm text-espresso-500">{t('catalog.emptyDesc')}</p>
          <button
            onClick={() => {
              setSearch('');
              setCategory('');
              setMinPrice('');
              setMaxPrice('');
              setSort('newest');
              setPage(1);
            }}
            className="btn-secondary mt-5 text-xs"
          >
            {t('catalog.resetFilters')}
          </button>
        </div>
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} onWishlist={handleWishlist} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-3">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="btn-secondary px-4 py-2 text-xs"
              >
                {t('catalog.prev')}
              </button>
              <span className="text-xs font-medium text-espresso-500">
                {t('catalog.pageOf', { page, total: totalPages })}
              </span>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="btn-secondary px-4 py-2 text-xs"
              >
                {t('catalog.next')}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function CatalogPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Loading...</div>}>
      <CatalogContent />
    </Suspense>
  );
}
