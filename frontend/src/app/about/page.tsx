import React from 'react';
import Link from 'next/link';

export const metadata = {
  title: 'About Us — BUTIK PUTRI',
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
      <div className="text-center space-y-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
          Our Story
        </p>
        <h1 className="font-serif text-4xl font-semibold text-espresso-900 sm:text-5xl">
          The Essence of <span className="text-blush-400">BUTIK PUTRI</span>
        </h1>
        <p className="mx-auto max-w-2xl text-sm leading-relaxed text-espresso-500">
          Crafted for women who value understated elegance, soft tailoring, and thoughtful
          fabrics across Indonesia.
        </p>
      </div>

      <div className="card-boutique overflow-hidden grid md:grid-cols-2">
        <img
          src="https://images.unsplash.com/photo-1483985988635-76728e1935b8?auto=format&fit=crop&w=900&q=80"
          alt="BUTIK PUTRI Atelier"
          className="h-full w-full object-cover"
        />
        <div className="p-8 sm:p-10 space-y-4 flex flex-col justify-center">
          <h2 className="font-serif text-2xl font-semibold text-espresso-900">
            Timeless Femininity, Modern Craft
          </h2>
          <p className="text-sm leading-relaxed text-espresso-700">
            Every collection at BUTIK PUTRI begins with fabric selection—breathable linens,
            luminous satin crepes, and structured tweeds suited for Indonesia&apos;s tropical
            climate while maintaining a poised, editorial drape.
          </p>
          <p className="text-sm leading-relaxed text-espresso-700">
            We produce in mindful, curated batches so each garment receives meticulous
            finishing from seamstresses who take pride in every stitch.
          </p>
          <div className="pt-2">
            <Link href="/catalog" className="btn-primary text-xs">
              Browse Collections
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
