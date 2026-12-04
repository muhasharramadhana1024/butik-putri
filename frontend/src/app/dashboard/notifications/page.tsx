'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, Check } from 'lucide-react';
import { ApiResponse, apiFetch } from '@/lib/api';
import { formatDateTime } from '@/lib/format';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const load = async () => {
    const res = await apiFetch<ApiResponse<{ notifications: NotificationItem[] }>>(
      '/notifications'
    );
    setNotifications(res.data.notifications);
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id: string) => {
    await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
  };

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-2xl font-semibold text-espresso-900">
        Notifications
      </h1>

      {notifications.length === 0 ? (
        <div className="card-boutique p-10 text-center text-sm text-espresso-500">
          You have no notifications yet.
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`card-boutique p-5 flex items-start justify-between gap-4 ${
                n.isRead ? 'opacity-80' : 'border-blush-200 bg-blush-50/30'
              }`}
            >
              <div className="flex gap-3.5">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blush-50 text-blush-400">
                  <Bell className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-semibold text-sm text-espresso-900">{n.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-espresso-700">
                    {n.message}
                  </p>
                  <div className="mt-2 flex items-center gap-3 text-[11px] text-espresso-500">
                    <span>{formatDateTime(n.createdAt)}</span>
                    {n.linkUrl && (
                      <Link href={n.linkUrl} className="text-blush-500 hover:underline">
                        View Details
                      </Link>
                    )}
                  </div>
                </div>
              </div>
              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => markRead(n.id)}
                  className="btn-secondary px-3 py-1.5 text-[11px] shrink-0"
                >
                  <Check className="h-3.5 w-3.5" />
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
