'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { Badge, Card, Spinner, StatCard } from '@/components/ui';
import { IconAlert, IconCheck, IconClock, IconCoins } from '@/components/icons';
import { formatDate, formatMoney } from '@/lib/format';

interface UpcomingCheck {
  id: string;
  checkNumber: string;
  bankName: string;
  dueDate: string;
  amount: string;
  status: string;
  customer: { companyName: string };
}
interface QuarterAlert {
  customerId: string;
  customerName: string;
  quarter: string;
  outstanding: string;
  dueDate: string;
}
interface Summary {
  totalReceivables: string;
  portfolioChecks: string;
  upcomingChecks: UpcomingCheck[];
  quarterAlerts: QuarterAlert[];
}

const fmtDueStr = (s: string) => s.split('-').reverse().join('.');

export default function DashboardPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: () => apiFetch<Summary>('/dashboard/summary'),
  });

  if (isLoading) return <Spinner label="Panel yükleniyor…" />;
  if (isError || !data)
    return (
      <Card>
        <p className="text-slate-500">Panel verileri yüklenemedi. Bu sayfa için yetkiniz olmayabilir.</p>
      </Card>
    );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Panel</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          icon={<IconCoins className="h-5 w-5" />}
          tone="brand"
          label="Toplam Açık Alacak"
          value={formatMoney(data.totalReceivables)}
        />
        <StatCard
          icon={<IconCheck className="h-5 w-5" />}
          tone="slate"
          label="Portföydeki Çekler"
          value={formatMoney(data.portfolioChecks)}
        />
        <StatCard
          icon={<IconAlert className="h-5 w-5" />}
          tone="red"
          label="Vadesi Yaklaşan Tahsilatlar"
          value={data.quarterAlerts.length}
        />
      </div>

      <Card>
        <div className="mb-4 flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600">
            <IconAlert className="h-4 w-4" />
          </span>
          <h2 className="text-lg font-bold tracking-tight">3 Aylık Tahsilat Uyarıları</h2>
        </div>
        {data.quarterAlerts.length > 0 ? (
          <div className="space-y-2">
            {data.quarterAlerts.map((a) => (
              <Link
                key={`${a.customerId}-${a.quarter}`}
                href={`/customers/${a.customerId}`}
                className="flex items-center justify-between rounded-xl border border-red-100 bg-red-50/60 px-4 py-3 transition hover:bg-red-50"
              >
                <div>
                  <div className="font-semibold text-red-800">{a.customerName}</div>
                  <div className="text-sm text-red-600">
                    {a.quarter} dönemi · son ödeme {fmtDueStr(a.dueDate)}
                  </div>
                </div>
                <div className="text-lg font-bold text-red-700">{formatMoney(a.outstanding)}</div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-slate-400">Vadesi gelen kapanmış çeyrek tahsilatı yok.</p>
        )}
      </Card>

      <Card>
        <div className="mb-4 flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
            <IconClock className="h-4 w-4" />
          </span>
          <h2 className="text-lg font-bold tracking-tight">Vadesi Yaklaşan Çekler</h2>
        </div>
        {data.upcomingChecks.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-medium">Çek No</th>
                  <th className="px-3 py-2 font-medium">Müşteri</th>
                  <th className="px-3 py-2 font-medium">Banka</th>
                  <th className="px-3 py-2 font-medium">Vade</th>
                  <th className="px-3 py-2 text-right font-medium">Tutar</th>
                  <th className="px-3 py-2 font-medium">Durum</th>
                </tr>
              </thead>
              <tbody>
                {data.upcomingChecks.map((c) => (
                  <tr key={c.id} className="border-t border-slate-100">
                    <td className="px-3 py-2.5 font-mono text-xs">{c.checkNumber}</td>
                    <td className="px-3 py-2.5 font-medium">{c.customer.companyName}</td>
                    <td className="px-3 py-2.5 text-slate-500">{c.bankName}</td>
                    <td className="px-3 py-2.5">{formatDate(c.dueDate)}</td>
                    <td className="px-3 py-2.5 text-right font-semibold">{formatMoney(c.amount)}</td>
                    <td className="px-3 py-2.5">
                      <Badge tone={c.status === 'PORTFOYDE' ? 'blue' : 'amber'}>{c.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-slate-400">Portföyde çek yok.</p>
        )}
      </Card>
    </div>
  );
}
