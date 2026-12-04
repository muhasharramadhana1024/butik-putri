'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { GoogleSignInButton } from '@/components/GoogleSignInButton';

export default function RegisterPage() {
  const router = useRouter();
  const { user, loading: authLoading, register, googleLogin } = useAuth();
  const { t } = useLanguage();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && user) {
      router.replace(user.role === 'ADMIN' ? '/admin' : '/dashboard');
    }
  }, [user, authLoading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError(t('auth.passwordMin'));
      return;
    }
    if (password !== confirmPassword) {
      setError(t('auth.passwordMismatch'));
      return;
    }

    setLoading(true);
    try {
      await register({ fullName, email, password, confirmPassword });
      router.replace('/dashboard');
    } catch (err) {
      setError((err as Error).message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = useCallback(
    async (idToken: string) => {
      setError(null);
      setLoading(true);
      try {
        const loggedIn = await googleLogin(idToken);
        router.replace(loggedIn.role === 'ADMIN' ? '/admin' : '/dashboard');
      } catch (err) {
        setError((err as Error).message || 'Google registration failed');
      } finally {
        setLoading(false);
      }
    },
    [googleLogin, router]
  );

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md items-center px-4 py-12">
      <div className="card-boutique w-full p-8 space-y-6">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-champagne-700">
            {t('auth.membership')}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-espresso-900">
            {t('auth.joinTitle')}
          </h1>
        </div>

        {error && (
          <div className="rounded-xl border border-blush-200 bg-blush-50 px-4 py-3 text-xs text-blush-600">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-espresso-700">
              {t('auth.fullNameLabel')}
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Putri Maharani"
              className="input-boutique"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-espresso-700">
              {t('auth.emailLabel')}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="putri@example.com"
              className="input-boutique"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-espresso-700">
              {t('auth.passwordLabel')}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input-boutique"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-espresso-700">
              {t('auth.confirmPasswordLabel')}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className="input-boutique"
            />
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('auth.creatingAccount')}
              </>
            ) : (
              t('auth.createAccountBtn')
            )}
          </button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-[#EFE5E0]" />
          <span className="mx-3 text-[11px] font-semibold uppercase tracking-wider text-espresso-500">
            {t('auth.or')}
          </span>
          <div className="flex-grow border-t border-[#EFE5E0]" />
        </div>

        <GoogleSignInButton
          onCredential={handleGoogle}
          onError={(msg) => setError(msg)}
          disabled={loading}
        />

        <p className="text-center text-xs text-espresso-500">
          {t('auth.alreadyHave')}{' '}
          <Link href="/login" className="font-semibold text-blush-500 hover:underline">
            {t('auth.signInLink')}
          </Link>
        </p>
      </div>
    </div>
  );
}
