'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Role } from '@stok/shared';
import { API_BASE, getAccessToken, setAccessToken } from './api';

export interface AuthUser {
  id?: string;
  name?: string;
  username: string;
  role: Role;
}

interface AuthContextValue {
  user: AuthUser | null;
  ready: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Role göre açılış sayfası (SALES panele erişemez). */
export const landingPath = (role: Role): string => (role === 'SALES' ? '/sales/new' : '/dashboard');

function decodeJwt(token: string): AuthUser | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1])) as {
      sub: string;
      username?: string;
      role: Role;
    };
    // Eski/geçersiz token (username içermez) → oturum yok say
    if (!payload.username) return null;
    return { id: payload.sub, username: payload.username, role: payload.role };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Sayfa yenilendiğinde refresh cookie ile oturumu kurtar.
    void (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
        });
        if (res.ok) {
          const data = (await res.json()) as { accessToken: string };
          const u = decodeJwt(data.accessToken);
          if (u) {
            setAccessToken(data.accessToken);
            setUser(u);
          }
        }
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const login = async (username: string, password: string) => {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      throw new Error(body?.message ?? 'Giriş başarısız');
    }
    const data = (await res.json()) as { user: AuthUser; accessToken: string };
    setAccessToken(data.accessToken);
    setUser(data.user);
  };

  const logout = async () => {
    const token = getAccessToken();
    try {
      await fetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
    } catch {
      // yoksay
    }
    setAccessToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, ready, login, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth, AuthProvider içinde kullanılmalı');
  return ctx;
}
