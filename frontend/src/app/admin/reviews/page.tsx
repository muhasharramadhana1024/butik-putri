'use client';

import React, { useEffect, useState } from 'react';
import { Trash2, Star } from 'lucide-react';
import { ApiResponse, apiFetch } from '@/lib/api';
import { ReviewItem } from '@/types';
import { formatDate } from '@/lib/format';

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);

  const load = async () => {
    const res = await apiFetch<ApiResponse<ReviewItem[]>>('/reviews/admin/all');
    setReviews(res.data);
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (id: string, status: 'APPROVED' | 'HIDDEN') => {
    await apiFetch(`/reviews/admin/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await load();
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this review permanently?')) return;
    await apiFetch(`/reviews/admin/${id}`, { method: 'DELETE' });
    await load();
  };

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl font-semibold text-espresso-900">
        Review Moderation
      </h1>

      {reviews.length === 0 ? (
        <div className="card-boutique p-10 text-center text-sm text-espresso-500">
          No customer reviews submitted yet.
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((rev) => (
            <div key={rev.id} className="card-boutique p-5 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-sm text-espresso-900">
                    {rev.product?.name} — {rev.user?.profile?.fullName || rev.user?.email}
                  </p>
                  <div className="mt-1 flex items-center gap-1 text-champagne-500">
                    {Array.from({ length: rev.rating }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-champagne-500" />
                    ))}
                    <span className="ml-2 text-espresso-500">
                      {formatDate(rev.createdAt)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateStatus(
                        rev.id,
                        rev.status === 'APPROVED' ? 'HIDDEN' : 'APPROVED'
                      )
                    }
                    className={`rounded-full px-3 py-1 text-[11px] font-medium ${
                      rev.status === 'APPROVED'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-ivory-200 text-espresso-500'
                    }`}
                  >
                    {rev.status}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(rev.id)}
                    className="text-espresso-500 hover:text-blush-600"
                    aria-label="Delete review"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <p className="text-espresso-700">{rev.comment}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
