'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { use, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Button, Card, EmptyState, Field, Input, Modal, Spinner } from '@/components/ui';
import { IconArrowLeft } from '@/components/icons';
import { formatDateTime, formatMoney, formatRate } from '@/lib/format';

interface PricingRule {
  id: string;
  vatRateOverride: string | null;
  discountRateOverride: string | null;
  isActive: boolean;
}

interface LedgerEntry {
  id: string;
  debitAmount: string;
  creditAmount: string;
  createdAt: string;
  account: { code: string; name: string };
  transaction: { description: string };
}

interface CustomerDetail {
  id: string;
  code: string;
  companyName: string;
  taxOffice?: string | null;
  taxNumber?: string | null;
  phone?: string | null;
  address?: string | null;
  riskLimit: string;
  status: boolean;
  activePricingRule: PricingRule | null;
  openBalance: string;
  recentEntries: LedgerEntry[];
}

export default function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const router = useRouter();
  const qc = useQueryClient();
  const [showDelete, setShowDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const deleteMutation = useMutation({
    mutationFn: () => apiFetch(`/customers/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['customers'] });
      router.push('/customers');
    },
    onError: (e: unknown) => setDeleteError(e instanceof Error ? e.message : 'Silinemedi'),
  });

  const { data, isLoading, isError } = useQuery({
    queryKey: ['customer', id],
    queryFn: () => apiFetch<CustomerDetail>(`/customers/${id}`),
  });

  if (isLoading) return <Spinner label="Yükleniyor…" />;
  if (isError || !data)
    return (
      <Card>
        <p className="text-slate-500">Müşteri yüklenemedi. Bu kayıt için yetkiniz olmayabilir.</p>
      </Card>
    );

  return (
    <div className="space-y-6">
      <Link
        href="/customers"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-700"
      >
        <IconArrowLeft className="h-4 w-4" />
        Cariler
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{data.companyName}</h1>
          <p className="font-mono text-sm text-slate-500">{data.code}</p>
          {isAdmin && (
            <button
              onClick={() => {
                setDeleteError(null);
                setShowDelete(true);
              }}
              className="mt-2 text-sm font-medium text-red-600 hover:text-red-700"
            >
              Cariyi sil
            </button>
          )}
        </div>
        <Card className="min-w-[220px]">
          <div className="text-sm text-slate-500">Açık Hesap Bakiyesi</div>
          <div
            className={`mt-1 text-2xl font-bold ${
              Number(data.openBalance) > 0 ? 'text-red-600' : 'text-green-600'
            }`}
          >
            {formatMoney(data.openBalance)}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="text-lg font-bold">Bilgiler</h2>
          <Row label="Vergi Dairesi" value={data.taxOffice} />
          <Row label="Vergi No" value={data.taxNumber} />
          <Row label="Telefon" value={data.phone} />
          <Row label="Adres" value={data.address} />
          <Row label="Risk Limiti" value={formatMoney(data.riskLimit)} />
        </Card>

        <PricingCard customerId={id} rule={data.activePricingRule} editable={isAdmin} />
      </div>

      <Card className="p-0">
        <h2 className="px-6 pt-6 text-lg font-bold">Cari Ekstre</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-6 py-3">Tarih</th>
                <th className="px-6 py-3">Açıklama</th>
                <th className="px-6 py-3">Hesap</th>
                <th className="px-6 py-3 text-right">Borç</th>
                <th className="px-6 py-3 text-right">Alacak</th>
              </tr>
            </thead>
            <tbody>
              {data.recentEntries.length > 0 ? (
                data.recentEntries.map((e) => (
                  <tr key={e.id} className="border-t border-slate-100">
                    <td className="px-6 py-3 text-slate-500">{formatDateTime(e.createdAt)}</td>
                    <td className="px-6 py-3">{e.transaction.description}</td>
                    <td className="px-6 py-3 text-slate-500">
                      {e.account.code} · {e.account.name}
                    </td>
                    <td className="px-6 py-3 text-right">
                      {Number(e.debitAmount) ? formatMoney(e.debitAmount) : '—'}
                    </td>
                    <td className="px-6 py-3 text-right">
                      {Number(e.creditAmount) ? formatMoney(e.creditAmount) : '—'}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5}>
                    <EmptyState title="Henüz hareket yok" hint="Satış veya tahsilat yapıldığında burada görünür." />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {isAdmin && (
        <Modal open={showDelete} onClose={() => setShowDelete(false)} title="Cariyi Sil">
          <div className="space-y-4">
            <p className="text-slate-600">
              <b>{data.companyName}</b> carisini silmek istediğinize emin misiniz? Bu işlem geri
              alınamaz. İşlem geçmişi (satış/çek/hareket) olan cariler silinemez.
            </p>
            {deleteError && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{deleteError}</p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setShowDelete(false)}>
                Vazgeç
              </Button>
              <Button
                variant="danger"
                disabled={deleteMutation.isPending}
                onClick={() => {
                  setDeleteError(null);
                  deleteMutation.mutate();
                }}
              >
                {deleteMutation.isPending ? 'Siliniyor…' : 'Evet, Sil'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium">{value || '—'}</span>
    </div>
  );
}

function PricingCard({
  customerId,
  rule,
  editable,
}: {
  customerId: string;
  rule: PricingRule | null;
  editable: boolean;
}) {
  const qc = useQueryClient();
  const [vat, setVat] = useState(
    rule?.vatRateOverride != null ? String(Number(rule.vatRateOverride) * 100) : '',
  );
  const [disc, setDisc] = useState(
    rule?.discountRateOverride != null ? String(Number(rule.discountRateOverride) * 100) : '',
  );
  const [msg, setMsg] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      apiFetch(`/customers/${customerId}/pricing-rule`, {
        method: 'PUT',
        body: JSON.stringify({
          vatRateOverride: vat === '' ? null : Number(vat) / 100,
          discountRateOverride: disc === '' ? null : Number(disc) / 100,
          isActive: true,
        }),
      }),
    onSuccess: () => {
      setMsg('Kaydedildi ✓');
      qc.invalidateQueries({ queryKey: ['customer', customerId] });
    },
    onError: (e: unknown) => setMsg(e instanceof Error ? e.message : 'Hata'),
  });

  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-bold">Özel Fiyat / İskonto Kuralı</h2>
      {!editable ? (
        <div className="space-y-2 text-sm">
          <Row label="KDV Oranı" value={formatRate(rule?.vatRateOverride)} />
          <Row label="İskonto Oranı" value={formatRate(rule?.discountRateOverride)} />
          {!rule && (
            <p className="text-slate-400">Özel kural yok — ürünün standart oranları kullanılır.</p>
          )}
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setMsg(null);
            mutation.mutate();
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="KDV Oranı (%)">
              <Input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={vat}
                onChange={(e) => setVat(e.target.value)}
                placeholder="varsayılan"
              />
            </Field>
            <Field label="İskonto (%)">
              <Input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={disc}
                onChange={(e) => setDisc(e.target.value)}
                placeholder="0"
              />
            </Field>
          </div>
          <p className="text-xs text-slate-400">
            Boş bırakılırsa ürünün standart değeri kullanılır. Kural satışta sepete otomatik
            uygulanır.
          </p>
          {msg && <p className="text-sm text-slate-600">{msg}</p>}
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Kaydediliyor…' : 'Kuralı Kaydet'}
          </Button>
        </form>
      )}
    </Card>
  );
}
