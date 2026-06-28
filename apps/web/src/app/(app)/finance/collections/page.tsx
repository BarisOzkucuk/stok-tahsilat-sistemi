'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { Button, Card, Field, Input, PageHeader } from '@/components/ui';
import { formatMoney } from '@/lib/format';

interface Customer {
  id: string;
  code: string;
  companyName: string;
}
interface CustomerDetail {
  openBalance: string;
}

const selectCls =
  'w-full rounded-xl border border-slate-300 px-4 py-3 text-base outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100';

export default function CollectionsPage() {
  const qc = useQueryClient();
  const [customerId, setCustomerId] = useState('');
  const [type, setType] = useState<'cash' | 'check'>('cash');
  const [amount, setAmount] = useState('');
  const [bankName, setBankName] = useState('');
  const [checkNumber, setCheckNumber] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [drawerInfo, setDrawerInfo] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const { data: customers } = useQuery({
    queryKey: ['customers', ''],
    queryFn: () => apiFetch<Customer[]>('/customers'),
  });
  const { data: detail } = useQuery({
    queryKey: ['customer', customerId],
    queryFn: () => apiFetch<CustomerDetail>(`/customers/${customerId}`),
    enabled: !!customerId,
  });

  const reset = () => {
    setAmount('');
    setBankName('');
    setCheckNumber('');
    setDueDate('');
    setDrawerInfo('');
  };

  const mutation = useMutation({
    mutationFn: () => {
      if (type === 'cash') {
        return apiFetch('/finance/collections/cash', {
          method: 'POST',
          body: JSON.stringify({ customerId, amount: Number(amount) || 0 }),
        });
      }
      return apiFetch('/finance/collections/check', {
        method: 'POST',
        body: JSON.stringify({
          customerId,
          amount: Number(amount) || 0,
          bankName,
          checkNumber,
          dueDate,
          drawerInfo: drawerInfo || undefined,
        }),
      });
    },
    onSuccess: () => {
      setMessage(type === 'cash' ? 'Nakit tahsilat kaydedildi ✓' : 'Çek kaydedildi ✓');
      reset();
      qc.invalidateQueries({ queryKey: ['customer', customerId] });
      qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
      qc.invalidateQueries({ queryKey: ['checks'] });
    },
    onError: (e: unknown) => setMessage(e instanceof Error ? e.message : 'Hata'),
  });

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <PageHeader title="Tahsilat" subtitle="Nakit veya çek ile cari tahsilatı" />

      <Card className="space-y-5">
        <Field label="Müşteri">
          <select
            className={selectCls}
            value={customerId}
            onChange={(e) => {
              setCustomerId(e.target.value);
              setMessage(null);
            }}
          >
            <option value="">— Müşteri seçin —</option>
            {customers?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.companyName} ({c.code})
              </option>
            ))}
          </select>
        </Field>

        {customerId && detail && (
          <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm">
            Güncel açık hesap bakiyesi:{' '}
            <span className="font-bold">{formatMoney(detail.openBalance)}</span>
          </div>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setType('cash')}
            className={`flex-1 rounded-xl px-4 py-3 font-semibold ${
              type === 'cash' ? 'bg-brand-600 text-white' : 'border border-slate-300 text-slate-600'
            }`}
          >
            Nakit
          </button>
          <button
            type="button"
            onClick={() => setType('check')}
            className={`flex-1 rounded-xl px-4 py-3 font-semibold ${
              type === 'check' ? 'bg-brand-600 text-white' : 'border border-slate-300 text-slate-600'
            }`}
          >
            Müşteri Çeki
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setMessage(null);
            mutation.mutate();
          }}
          className="space-y-4"
        >
          <Field label="Tutar (₺)">
            <Input
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </Field>

          {type === 'check' && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Banka">
                  <Input value={bankName} onChange={(e) => setBankName(e.target.value)} required />
                </Field>
                <Field label="Çek No">
                  <Input
                    value={checkNumber}
                    onChange={(e) => setCheckNumber(e.target.value)}
                    required
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Vade Tarihi">
                  <Input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    required
                  />
                </Field>
                <Field label="Keşideci (ciro ise)">
                  <Input value={drawerInfo} onChange={(e) => setDrawerInfo(e.target.value)} />
                </Field>
              </div>
            </>
          )}

          {message && (
            <p
              className={`rounded-lg px-3 py-2 text-sm ${
                message.includes('✓') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
              }`}
            >
              {message}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={!customerId || mutation.isPending}>
            {mutation.isPending ? 'Kaydediliyor…' : 'Tahsilatı Kaydet'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
