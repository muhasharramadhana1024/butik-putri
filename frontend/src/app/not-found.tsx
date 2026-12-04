'use client';

import React from 'react';
import Link from 'next/link';
import { useLanguage } from '@/context/LanguageContext';

export default function NotFoundPage() {
  const { t } = useLanguage();
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <p className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
        404
      </p>
      <h1 className="mt-2 font-serif text-4xl font-semibold text-espresso-900">
        {t('common.notFound')}
      </h1>
      <p className="mt-3 text-sm text-espresso-500">{t('common.notFoundDesc')}</p>
      <Link href="/" className="btn-primary mt-6">
        {t('common.returnHome')}
      </Link>
    </div>
  );
}
