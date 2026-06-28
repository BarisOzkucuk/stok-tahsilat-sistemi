'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ComponentType, type SVGProps } from 'react';
import type { Role } from '@stok/shared';
import { useAuth } from '@/lib/auth';
import { LogoMark, Spinner } from '@/components/ui';
import {
  IconBox,
  IconCart,
  IconCheck,
  IconGrid,
  IconLogout,
  IconUsers,
  IconWallet,
} from '@/components/icons';

type NavItem = { href: string; label: string; icon: ComponentType<SVGProps<SVGSVGElement>>; roles: Role[] };

const NAV: NavItem[] = [
  { href: '/dashboard', label: 'Panel', icon: IconGrid, roles: ['ADMIN', 'FINANCE'] },
  { href: '/sales/new', label: 'Satış', icon: IconCart, roles: ['ADMIN', 'FINANCE', 'SALES'] },
  { href: '/finance/collections', label: 'Tahsilat', icon: IconWallet, roles: ['ADMIN', 'FINANCE'] },
  { href: '/finance/checks', label: 'Çekler', icon: IconCheck, roles: ['ADMIN', 'FINANCE'] },
  { href: '/customers', label: 'Cariler', icon: IconUsers, roles: ['ADMIN', 'FINANCE', 'SALES'] },
  { href: '/products', label: 'Ürünler', icon: IconBox, roles: ['ADMIN', 'FINANCE', 'SALES'] },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, ready, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (ready && !user) router.replace('/login');
  }, [ready, user, router]);

  if (!ready || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner label="Yükleniyor…" />
      </div>
    );
  }

  const nav = NAV.filter((n) => n.roles.includes(user.role));

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <LogoMark />
            <span className="hidden text-lg font-bold tracking-tight text-slate-800 sm:block">
              Stok &amp; Tahsilat
            </span>
          </div>

          <nav className="order-3 flex w-full flex-wrap gap-1 sm:order-2 sm:w-auto">
            {nav.map((n) => {
              const active = pathname.startsWith(n.href);
              const Icon = n.icon;
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                    active
                      ? 'bg-brand-600 text-white shadow-sm shadow-brand-600/25'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {n.label}
                </Link>
              );
            })}
          </nav>

          <div className="order-2 flex items-center gap-2 sm:order-3">
            <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
                {(user.username ?? '?').charAt(0).toUpperCase()}
              </span>
              <div className="hidden text-right leading-tight sm:block">
                <div className="text-xs font-medium text-slate-700">{user.username}</div>
                <div className="text-[10px] uppercase tracking-wide text-slate-400">{user.role}</div>
              </div>
            </div>
            <button
              onClick={() => {
                void logout();
                router.replace('/login');
              }}
              aria-label="Çıkış"
              title="Çıkış"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300 text-slate-500 hover:bg-slate-50 hover:text-slate-700"
            >
              <IconLogout className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
