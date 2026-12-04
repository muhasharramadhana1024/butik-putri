'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import { ApiResponse, apiFetch } from '@/lib/api';
import { Product } from '@/types';
import { formatIDR } from '@/lib/format';

interface WishlistEntry {
  id: string;
  productId: string;
  product: Product;
}

export default function WishlistPage() {
  const [items, setItems] = useState<WishlistEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<ApiResponse<WishlistEntry[]>>('/wishlist');
      setItems(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleRemove = async (productId: string) => {
    const res = await apiFetch<ApiResponse<WishlistEntry[]>>(`/wishlist/${productId}`, {
      method: 'DELETE',
    });
    setItems(res.data);
  };

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-2xl font-semibold text-espresso-900">
        Saved Wishlist
      </h1>

      {loading ? (
        <p className="text-sm text-espresso-500">Loading wishlist...</p>
      ) : items.length === 0 ? (
        <div className="card-boutique p-10 text-center space-y-3">
          <p className="text-sm text-espresso-500">No saved items in your wishlist yet.</p>
          <Link href="/catalog" className="btn-primary text-xs">
            Explore Collections
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((entry) => (
            <div key={entry.id} className="card-boutique overflow-hidden">
              <Link href={`/products/${entry.product.slug}`} className="block aspect-[3/4]">
                <img
                  src={
                    entry.product.images?.[0]?.imageUrl ||
                    'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=600&q=80'
                  }
                  alt={entry.product.name}
                  className="h-full w-full object-cover"
                />
              </Link>
              <div className="p-4 flex items-center justify-between gap-2">
                <div>
                  <Link
                    href={`/products/${entry.product.slug}`}
                    className="font-serif text-base font-medium text-espresso-900 hover:text-blush-500"
                  >
                    {entry.product.name}
                  </Link>
                  <p className="text-xs font-semibold text-espresso-700 mt-0.5">
                    {formatIDR(entry.product.discountPrice ?? entry.product.regularPrice)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemove(entry.productId)}
                  aria-label="Remove from wishlist"
                  className="rounded-full p-2 text-espresso-500 hover:bg-blush-50 hover:text-blush-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
