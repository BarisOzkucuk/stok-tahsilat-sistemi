'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { Badge, Card, EmptyState, PageHeader, Spinner } from '@/components/ui';
import { IconInbox } from '@/components/icons';
import { formatDate, formatMoney } from '@/lib/format';

interface Check {
  id: string;
  checkNumber: string;
  bankName: string;
  dueDate: string;
  amount: string;
  status: 'PORTFOYDE' | 'TAHSILDE' | 'TAHSIL_EDILDI' | 'KARSILIKSIZ' | 'IADE';
  customer: { code: string; companyName: string };
}

const STATUS_TONE: Record<string, 'blue' | 'amber' | 'green' | 'red' | 'slate'> = {
  PORTFOYDE: 'blue',
  TAHSILDE: 'amber',
  TAHSIL_EDILDI: 'green',
  KARSILIKSIZ: 'red',
  IADE: 'slate',
};

// Hangi statüden hangi aksiyonlar yapılabilir
const ACTIONS: Record<string, { to: string; label: string; variant?: 'primary' | 'ghost' | 'danger' }[]> = {
  PORTFOYDE: [
    { to: 'TAHSILDE', label: 'Tahsile Ver' },
    { to: 'TAHSIL_EDILDI', label: 'Tahsil Edildi' },
    { to: 'KARSILIKSIZ', label: 'Karşılıksız', variant: 'danger' },
    { to: 'IADE', label: 'İade', variant: 'ghost' },
  ],
  TAHSILDE: [
    { to: 'TAHSIL_EDILDI', label: 'Tahsil Edildi' },
    { to: 'KARSILIKSIZ', label: 'Karşılıksız', variant: 'danger' },
    { to: 'IADE', label: 'İade', variant: 'ghost' },
  ],
};

const FILTERS = ['', 'PORTFOYDE', 'TAHSILDE', 'TAHSIL_EDILDI', 'KARSILIKSIZ', 'IADE'];

export default function ChecksPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['checks', filter],
    queryFn: () => apiFetch<Check[]>(`/finance/checks${filter ? `?status=${filter}` : ''}`),
  });

  const mutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/finance/checks/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['checks'] });
      qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (e: unknown) => setError(e instanceof Error ? e.message : 'Hata'),
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Çek Portföyü" subtitle="Alınan çeklerin yaşam döngüsü">
        <div className="flex flex-wrap gap-1">
          {FILTERS.map((f) => (
            <button
              key={f || 'all'}
              onClick={() => setFilter(f)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                filter === f ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100'
              }`}
            >
              {f || 'Tümü'}
            </button>
          ))}
        </div>
      </PageHeader>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {isLoading ? (
        <Spinner label="Çekler yükleniyor…" />
      ) : (
        <Card className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3">Çek No</th>
                  <th className="px-4 py-3">Müşteri</th>
                  <th className="px-4 py-3">Banka</th>
                  <th className="px-4 py-3">Vade</th>
                  <th className="px-4 py-3 text-right">Tutar</th>
                  <th className="px-4 py-3">Durum</th>
                  <th className="px-4 py-3">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {data && data.length > 0 ? (
                  data.map((c) => (
                    <tr key={c.id} className="border-t border-slate-100">
                      <td className="px-4 py-3 font-mono text-xs">{c.checkNumber}</td>
                      <td className="px-4 py-3 font-medium">{c.customer.companyName}</td>
                      <td className="px-4 py-3 text-slate-500">{c.bankName}</td>
                      <td className="px-4 py-3">{formatDate(c.dueDate)}</td>
                      <td className="px-4 py-3 text-right font-semibold">{formatMoney(c.amount)}</td>
                      <td className="px-4 py-3">
                        <Badge tone={STATUS_TONE[c.status]}>{c.status}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {(ACTIONS[c.status] ?? []).map((a) => (
                            <button
                              key={a.to}
                              disabled={mutation.isPending}
                              onClick={() => {
                                setError(null);
                                mutation.mutate({ id: c.id, status: a.to });
                              }}
                              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                                a.variant === 'danger'
                                  ? 'bg-red-50 text-red-700 hover:bg-red-100'
                                  : a.variant === 'ghost'
                                    ? 'text-slate-500 hover:bg-slate-100'
                                    : 'bg-brand-50 text-brand-700 hover:bg-brand-100'
                              }`}
                            >
                              {a.label}
                            </button>
                          ))}
                          {!ACTIONS[c.status] && <span className="text-xs text-slate-400">—</span>}
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7}>
                      <EmptyState icon={<IconInbox className="h-6 w-6" />} title="Çek bulunamadı" />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
