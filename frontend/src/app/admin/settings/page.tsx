'use client';

import React, { useEffect, useState } from 'react';
import { ApiResponse, PaginatedResponse, apiFetch } from '@/lib/api';
import { StoreSettings } from '@/types';
import { formatDateTime } from '@/lib/format';

interface AuditLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  admin: { email: string; profile?: { fullName: string } | null };
}

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [announcementTitle, setAnnouncementTitle] = useState('');
  const [announcementMsg, setAnnouncementMsg] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    const [sRes, lRes] = await Promise.all([
      apiFetch<ApiResponse<StoreSettings>>('/settings'),
      apiFetch<PaginatedResponse<AuditLogEntry>>('/admin/audit-logs?limit=20'),
    ]);
    setSettings(sRes.data);
    setLogs(lRes.data);
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setMsg(null);
    await apiFetch('/settings', {
      method: 'PATCH',
      body: JSON.stringify({
        storeName: settings.storeName,
        contactEmail: settings.contactEmail,
        contactPhone: settings.contactPhone,
        whatsappNumber: settings.whatsappNumber,
        instagramUrl: settings.instagramUrl || '',
        storeAddress: settings.storeAddress || '',
        defaultReservationHours: Number(settings.defaultReservationHours),
        paymentGatewayProvider: settings.paymentGatewayProvider || null,
      }),
    });
    setMsg('Store settings saved.');
    await load();
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    await apiFetch('/notifications/admin/broadcast', {
      method: 'POST',
      body: JSON.stringify({
        title: announcementTitle,
        message: announcementMsg,
        type: 'ANNOUNCEMENT',
      }),
    });
    setAnnouncementTitle('');
    setAnnouncementMsg('');
    setMsg('Announcement broadcast to all customers.');
    await load();
  };

  if (!settings) return <p className="text-sm text-espresso-500">Loading settings...</p>;

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl font-semibold text-espresso-900">
        Store Settings &amp; Audit Logs
      </h1>

      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          {msg}
        </div>
      )}

      <form onSubmit={handleSave} className="card-boutique p-6 space-y-4">
        <h2 className="font-serif text-lg font-semibold text-espresso-900">
          Boutique Configuration
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium">Store Name</label>
            <input
              value={settings.storeName}
              onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
              className="input-boutique"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">WhatsApp Number</label>
            <input
              value={settings.whatsappNumber}
              onChange={(e) =>
                setSettings({ ...settings, whatsappNumber: e.target.value })
              }
              className="input-boutique"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Contact Email</label>
            <input
              value={settings.contactEmail}
              onChange={(e) =>
                setSettings({ ...settings, contactEmail: e.target.value })
              }
              className="input-boutique"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              Stock Reservation Hours
            </label>
            <input
              type="number"
              min={1}
              max={168}
              value={settings.defaultReservationHours}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  defaultReservationHours: Number(e.target.value),
                })
              }
              className="input-boutique"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium">Store Address</label>
            <input
              value={settings.storeAddress || ''}
              onChange={(e) =>
                setSettings({ ...settings, storeAddress: e.target.value })
              }
              className="input-boutique"
            />
          </div>
          <div className="sm:col-span-2 rounded-xl border border-dashed border-champagne-300 bg-ivory-50 p-4 text-xs text-espresso-500">
            <strong>Payment Gateway Placeholder:</strong> Currently{' '}
            <span className="font-semibold text-blush-600">INACTIVE</span>. Saving a
            provider note does not activate payment processing until a gateway integration
            is implemented.
          </div>
        </div>
        <button type="submit" className="btn-primary text-xs">
          Save Settings
        </button>
      </form>

      <form onSubmit={handleBroadcast} className="card-boutique p-6 space-y-3">
        <h2 className="font-serif text-lg font-semibold text-espresso-900">
          Broadcast Notification
        </h2>
        <input
          required
          placeholder="Announcement Title"
          value={announcementTitle}
          onChange={(e) => setAnnouncementTitle(e.target.value)}
          className="input-boutique"
        />
        <textarea
          required
          rows={2}
          placeholder="Message to all customers..."
          value={announcementMsg}
          onChange={(e) => setAnnouncementMsg(e.target.value)}
          className="input-boutique"
        />
        <button type="submit" className="btn-secondary text-xs">
          Send Announcement
        </button>
      </form>

      <div className="card-boutique p-6">
        <h2 className="font-serif text-lg font-semibold text-espresso-900">
          Administrator Audit Logs
        </h2>
        <div className="mt-3 divide-y divide-[#EFE5E0] text-xs">
          {logs.map((log) => (
            <div key={log.id} className="py-2.5 flex justify-between gap-4">
              <div>
                <span className="font-semibold text-espresso-900">{log.action}</span>{' '}
                <span className="text-espresso-500">
                  ({log.entityType} #{log.entityId.slice(0, 8)})
                </span>
              </div>
              <span className="text-espresso-500 shrink-0">
                {log.admin.email} • {formatDateTime(log.createdAt)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
