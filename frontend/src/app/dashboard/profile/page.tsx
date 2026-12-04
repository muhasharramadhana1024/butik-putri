'use client';

import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { ApiResponse, apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { GoogleSignInButton } from '@/components/GoogleSignInButton';

export default function ProfilePage() {
  const { user, refreshUser, linkGoogle } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      await apiFetch('/customer/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName,
          phone: phone || null,
          avatarUrl: avatarUrl || null,
        }),
      });
      await refreshUser();
      setMsg('Profile updated successfully.');
    } catch (error) {
      setErr((error as Error).message);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr(null);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await apiFetch<ApiResponse<{ imageUrl: string; imagePublicId: string }>>(
        '/uploads/avatar',
        { method: 'POST', body: formData }
      );
      setAvatarUrl(res.data.imageUrl);
      await apiFetch('/customer/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          avatarUrl: res.data.imageUrl,
          avatarPublicId: res.data.imagePublicId,
        }),
      });
      await refreshUser();
      setMsg('Profile photo updated.');
    } catch (error) {
      setErr((error as Error).message);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      await apiFetch('/customer/password', {
        method: 'PATCH',
        body: JSON.stringify({
          ...(user?.hasPassword ? { currentPassword } : {}),
          newPassword,
        }),
      });
      setCurrentPassword('');
      setNewPassword('');
      await refreshUser();
      setMsg('Password saved successfully.');
    } catch (error) {
      setErr((error as Error).message);
    }
  };

  const handleLinkGoogle = async (idToken: string) => {
    setMsg(null);
    setErr(null);
    try {
      await linkGoogle(idToken);
      setMsg('Google account linked successfully. You can now sign in with either method.');
    } catch (error) {
      setErr((error as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-xl border border-blush-200 bg-blush-50 px-4 py-3 text-xs text-blush-600">
          {err}
        </div>
      )}

      <form onSubmit={handleProfileSave} className="card-boutique p-6 space-y-4">
        <h1 className="font-serif text-2xl font-semibold text-espresso-900">
          Profile Information
        </h1>

        <div className="flex items-center gap-4">
          <img
            src={
              avatarUrl ||
              'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'
            }
            alt="Profile avatar"
            className="h-16 w-16 rounded-full object-cover border border-[#EFE5E0]"
          />
          <div>
            <label className="btn-secondary cursor-pointer px-4 py-2 text-xs">
              Upload Photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-espresso-700">
              Full Name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="input-boutique"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-espresso-700">
              Phone Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="input-boutique"
            />
          </div>
        </div>

        <button type="submit" className="btn-primary text-xs">
          Save Profile
        </button>
      </form>

      {/* Account Linking Section */}
      <div className="card-boutique p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold text-espresso-900">
          Connected Sign-In Methods
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <div className="rounded-xl border border-[#EFE5E0] bg-ivory-50 p-4 flex items-center justify-between">
            <div>
              <p className="font-semibold text-espresso-900">Email &amp; Password</p>
              <p className="text-espresso-500 mt-0.5">{user?.email}</p>
            </div>
            <span className="font-medium text-champagne-700">
              {user?.hasPassword ? 'Active' : 'Not set'}
            </span>
          </div>
          <div className="rounded-xl border border-[#EFE5E0] bg-ivory-50 p-4 flex items-center justify-between">
            <div>
              <p className="font-semibold text-espresso-900">Google Sign-In</p>
              <p className="text-espresso-500 mt-0.5">
                {user?.hasGoogle ? 'Linked to Google' : 'Not linked yet'}
              </p>
            </div>
            {user?.hasGoogle && (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            )}
          </div>
        </div>

        {!user?.hasGoogle && (
          <div className="pt-2 space-y-2">
            <p className="text-xs text-espresso-500">
              Link your Google account ({user?.email}) to sign in with Google in the
              future:
            </p>
            <GoogleSignInButton
              onCredential={handleLinkGoogle}
              onError={(msg) => setErr(msg)}
            />
          </div>
        )}
      </div>

      <form onSubmit={handlePasswordChange} className="card-boutique p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold text-espresso-900">
          {user?.hasPassword ? 'Change Password' : 'Set a Password'}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {user?.hasPassword && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-espresso-700">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="input-boutique"
              />
            </div>
          )}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-espresso-700">
              New Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="input-boutique"
            />
          </div>
        </div>
        <button type="submit" className="btn-secondary text-xs">
          {user?.hasPassword ? 'Update Password' : 'Set Password'}
        </button>
      </form>
    </div>
  );
}
