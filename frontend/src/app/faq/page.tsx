import React from 'react';

export const metadata = {
  title: 'FAQ — BUTIK PUTRI',
};

const faqs = [
  {
    q: 'How does stock reservation work at checkout?',
    a: 'When you place an order, your selected size and color variant is reserved exclusively for you for 24 hours (or the duration configured by the boutique). If payment is not completed within that window, the order expires automatically and the stock is released.',
  },
  {
    q: 'Why is payment currently unavailable at checkout?',
    a: 'BUTIK PUTRI is finalizing our official payment gateway integration. You may place an order to reserve your pieces, and our team will notify you once verified payment options are active.',
  },
  {
    q: 'Where does BUTIK PUTRI ship?',
    a: 'We deliver across all provinces in Indonesia. Once an order is confirmed paid, our team packs your garments and provides a courier tracking number (resi) in your Order History.',
  },
  {
    q: 'How can I ask about sizing or fabric care?',
    a: 'Every product page includes a direct WhatsApp Stylist button so you can ask about measurements, fit, or care instructions.',
  },
];

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8 space-y-8">
      <div className="text-center space-y-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
          Client Guide
        </p>
        <h1 className="font-serif text-4xl font-semibold text-espresso-900">
          Frequently Asked Questions
        </h1>
      </div>

      <div className="space-y-4">
        {faqs.map((item) => (
          <div key={item.q} className="card-boutique p-6">
            <h2 className="font-serif text-lg font-medium text-espresso-900">{item.q}</h2>
            <p className="mt-2 text-sm leading-relaxed text-espresso-500">{item.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
