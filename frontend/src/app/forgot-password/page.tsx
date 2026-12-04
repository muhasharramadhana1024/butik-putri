'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setSubmitted(true);
    } catch (err) {
      setError((err as Error).message || 'Unable to process password reset request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md items-center px-4 py-12">
      <div className="card-boutique w-full p-8 space-y-5">
        <h1 className="font-serif text-3xl font-semibold text-espresso-900">
          Forgot Password
        </h1>

        {error && (
          <div className="rounded-xl border border-blush-200 bg-blush-50 px-4 py-3 text-xs text-blush-600">
            {error}
          </div>
        )}

        {submitted ? (
          <div className="space-y-4 text-sm text-espresso-700">
            <p>
              If an account exists for <strong>{email}</strong>, a password reset link has
              been sent to your inbox.
            </p>
            <Link href="/login" className="btn-primary w-full">
              Return to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs text-espresso-500">
              Enter your registered email address and we will send you a single-use
              password reset link valid for 1 hour.
            </p>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="putri@example.com"
              className="input-boutique"
            />
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Sending...' : 'Send Reset Link'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
