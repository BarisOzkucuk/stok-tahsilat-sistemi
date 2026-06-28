'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  SearchInput,
  Spinner,
} from '@/components/ui';
import { IconInbox, IconPlus, IconUpload } from '@/components/icons';
import { ImportModal } from './import-modal';

interface Customer {
  id: string;
  code: string;
  companyName: string;
  phone?: string | null;
  status: boolean;
}

export default function CustomersPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const isAdmin = user?.role === 'ADMIN';

  const { data, isLoading } = useQuery({
    queryKey: ['customers', search],
    queryFn: () =>
      apiFetch<Customer[]>(`/customers${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Cariler" subtitle="Müşteri kartları ve cari hesaplar">
        {isAdmin && (
          <>
            <Button variant="ghost" onClick={() => setShowImport(true)}>
              <IconUpload className="h-4 w-4" />
              Excel&apos;den Yükle
            </Button>
            <Button onClick={() => setShowCreate(true)}>
              <IconPlus className="h-4 w-4" />
              Yeni Cari
            </Button>
          </>
        )}
      </PageHeader>

      <SearchInput
        placeholder="Ünvan, kod veya vergi no ara…"
        value={search}
        onChange={setSearch}
      />

      {isLoading ? (
        <Spinner label="Cariler yükleniyor…" />
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Kod</th>
                  <th className="px-4 py-3 font-medium">Ünvan</th>
                  <th className="px-4 py-3 font-medium">Telefon</th>
                  <th className="px-4 py-3 font-medium">Durum</th>
                </tr>
              </thead>
              <tbody>
                {data && data.length > 0 ? (
                  data.map((c) => (
                    <tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs">{c.code}</td>
                      <td className="px-4 py-3 font-medium">
                        <Link href={`/customers/${c.id}`} className="text-brand-700 hover:underline">
                          {c.companyName}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-500">{c.phone ?? '—'}</td>
                      <td className="px-4 py-3">
                        {c.status ? <Badge tone="green">Aktif</Badge> : <Badge>Pasif</Badge>}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4}>
                      <EmptyState
                        icon={<IconInbox className="h-6 w-6" />}
                        title="Cari bulunamadı"
                        hint={isAdmin ? 'Yeni cari ekleyin veya Excel’den yükleyin.' : undefined}
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {isAdmin && <CreateCustomerModal open={showCreate} onClose={() => setShowCreate(false)} />}
      {isAdmin && (
        <ImportModal
          open={showImport}
          onClose={() => setShowImport(false)}
          onDone={() => qc.invalidateQueries({ queryKey: ['customers'] })}
        />
      )}
    </div>
  );
}

const EMPTY = { code: '', companyName: '', taxNumber: '', phone: '', address: '', riskLimit: '0' };

function CreateCustomerModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({ ...EMPTY });
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      apiFetch('/customers', {
        method: 'POST',
        body: JSON.stringify({
          code: form.code,
          companyName: form.companyName,
          riskLimit: Number(form.riskLimit) || 0,
          taxNumber: form.taxNumber || undefined,
          phone: form.phone || undefined,
          address: form.address || undefined,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['customers'] });
      setForm({ ...EMPTY });
      onClose();
    },
    onError: (e: unknown) => setError(e instanceof Error ? e.message : 'Hata'),
  });

  const set =
    (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Modal open={open} onClose={onClose} title="Yeni Cari">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Cari Kodu">
            <Input value={form.code} onChange={set('code')} required />
          </Field>
          <Field label="Risk Limiti (₺)">
            <Input type="number" min="0" value={form.riskLimit} onChange={set('riskLimit')} />
          </Field>
        </div>
        <Field label="Ünvan">
          <Input value={form.companyName} onChange={set('companyName')} required />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Vergi No">
            <Input value={form.taxNumber} onChange={set('taxNumber')} />
          </Field>
          <Field label="Telefon">
            <Input value={form.phone} onChange={set('phone')} />
          </Field>
        </div>
        <Field label="Adres">
          <Input value={form.address} onChange={set('address')} />
        </Field>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Vazgeç
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Kaydediliyor…' : 'Kaydet'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
