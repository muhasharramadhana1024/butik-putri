'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ApiResponse, apiFetch } from '@/lib/api';
import { AuthUser, StoreSettings } from '@/types';

interface AuthContextValue {
  user: AuthUser | null;
  settings: StoreSettings | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (input: {
    fullName: string;
    email: string;
    password: string;
    confirmPassword: string;
    phone?: string;
  }) => Promise<AuthUser>;
  googleLogin: (idToken: string) => Promise<AuthUser>;
  linkGoogle: (idToken: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiFetch<ApiResponse<AuthUser>>('/auth/me');
      setUser(res.data);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    async function init() {
      try {
        const [meRes, settingsRes] = await Promise.allSettled([
          apiFetch<ApiResponse<AuthUser>>('/auth/me'),
          apiFetch<ApiResponse<StoreSettings>>('/settings'),
        ]);

        if (meRes.status === 'fulfilled') {
          setUser(meRes.value.data);
        }
        if (settingsRes.status === 'fulfilled') {
          setSettings(settingsRes.value.data);
        }
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await apiFetch<ApiResponse<{ user: AuthUser }>>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (input: {
    fullName: string;
    email: string;
    password: string;
    confirmPassword: string;
    phone?: string;
  }) => {
    const res = await apiFetch<ApiResponse<{ user: AuthUser }>>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setUser(res.data.user);
    return res.data.user;
  };

  const googleLogin = async (idToken: string) => {
    const res = await apiFetch<ApiResponse<{ user: AuthUser }>>('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    });
    setUser(res.data.user);
    return res.data.user;
  };

  const linkGoogle = async (idToken: string) => {
    const res = await apiFetch<ApiResponse<AuthUser>>('/auth/link-google', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    });
    setUser(res.data);
    return res.data;
  };

  const logout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        settings,
        loading,
        refreshUser,
        login,
        register,
        googleLogin,
        linkGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
