'use client';

import React from 'react';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { buildWhatsAppUrl } from '@/lib/format';

export default function ContactPage() {
  const { settings } = useAuth();
  const whatsapp =
    settings?.whatsappNumber || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '6281234567890';
  const waUrl = buildWhatsAppUrl(
    whatsapp,
    'Halo BUTIK PUTRI, saya ingin menghubungi tim layanan pelanggan.'
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
      <div className="text-center space-y-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
          Client Concierge
        </p>
        <h1 className="font-serif text-4xl font-semibold text-espresso-900">
          Contact BUTIK PUTRI
        </h1>
        <p className="text-sm text-espresso-500">
          Our boutique stylists are delighted to assist with sizing, orders, and styling advice.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="card-boutique p-7 space-y-5">
          <h2 className="font-serif text-xl font-semibold text-espresso-900">
            Boutique Information
          </h2>
          <div className="space-y-4 text-sm text-espresso-700">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-4 w-4 text-blush-400 shrink-0" />
              <span>
                {settings?.storeAddress || 'Jl. Kemang Raya No. 48, Jakarta Selatan, Indonesia'}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-blush-400 shrink-0" />
              <span>{settings?.contactEmail || 'hello@butikputri.com'}</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="h-4 w-4 text-blush-400 shrink-0" />
              <span>{settings?.contactPhone || '+62 812-3456-7890'}</span>
            </div>
          </div>
        </div>

        <div className="card-boutique p-7 flex flex-col justify-between bg-gradient-to-br from-white to-blush-50/60">
          <div className="space-y-3">
            <h2 className="font-serif text-xl font-semibold text-espresso-900">
              WhatsApp Concierge
            </h2>
            <p className="text-sm leading-relaxed text-espresso-500">
              Prefer instant personal assistance? Connect directly with our boutique team on
              WhatsApp for sizing guidance or order inquiries.
            </p>
          </div>
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary mt-6"
          >
            <MessageCircle className="h-4 w-4" />
            Chat on WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}
