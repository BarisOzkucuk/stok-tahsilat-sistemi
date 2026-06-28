'use client';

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
import { IconInbox, IconPlus } from '@/components/icons';
import { formatMoney, formatRate } from '@/lib/format';

interface Product {
  id: string;
  sku: string;
  name: string;
  unitPrice: string;
  defaultVatRate: string;
  stockQuantity: number;
  isActive: boolean;
}

export default function ProductsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Product | null>(null);
  const [showModal, setShowModal] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['products', search],
    queryFn: () =>
      apiFetch<Product[]>(`/products${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  });

  const openNew = () => {
    setEditing(null);
    setShowModal(true);
  };
  const openEdit = (p: Product) => {
    setEditing(p);
    setShowModal(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Ürünler" subtitle="Ürün katalogu, fiyat ve stok">
        {isAdmin && (
          <Button onClick={openNew}>
            <IconPlus className="h-4 w-4" />
            Yeni Ürün
          </Button>
        )}
      </PageHeader>

      <SearchInput
        placeholder="Ürün adı veya SKU ara…"
        value={search}
        onChange={setSearch}
      />

      {isLoading ? (
        <Spinner label="Ürünler yükleniyor…" />
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Ürün</th>
                  <th className="px-4 py-3 text-right">Birim Fiyat</th>
                  <th className="px-4 py-3 text-right">KDV</th>
                  <th className="px-4 py-3 text-right">Stok</th>
                  {isAdmin && <th className="px-4 py-3" />}
                </tr>
              </thead>
              <tbody>
                {data && data.length > 0 ? (
                  data.map((p) => (
                    <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs">{p.sku}</td>
                      <td className="px-4 py-3 font-medium">{p.name}</td>
                      <td className="px-4 py-3 text-right">{formatMoney(p.unitPrice)}</td>
                      <td className="px-4 py-3 text-right">{formatRate(p.defaultVatRate)}</td>
                      <td className="px-4 py-3 text-right">
                        {p.stockQuantity > 0 ? (
                          p.stockQuantity
                        ) : (
                          <Badge tone="amber">Stok yok</Badge>
                        )}
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => openEdit(p)}
                            className="text-sm font-semibold text-brand-700 hover:underline"
                          >
                            Düzenle
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={isAdmin ? 6 : 5}>
                      <EmptyState
                        icon={<IconInbox className="h-6 w-6" />}
                        title="Ürün bulunamadı"
                        hint={isAdmin ? 'Yeni ürün ekleyin.' : undefined}
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {isAdmin && (
        <ProductModal open={showModal} product={editing} onClose={() => setShowModal(false)} />
      )}
    </div>
  );
}

function ProductModal({
  open,
  product,
  onClose,
}: {
  open: boolean;
  product: Product | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const isEdit = !!product;
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(() => ({
    sku: product?.sku ?? '',
    name: product?.name ?? '',
    unitPrice: product ? String(Number(product.unitPrice)) : '',
    vat: product ? String(Number(product.defaultVatRate) * 100) : '20',
    stock: product ? String(product.stockQuantity) : '0',
  }));

  // Modal her açıldığında formu ilgili ürüne göre sıfırla
  const [lastId, setLastId] = useState<string | null>(product?.id ?? null);
  if (open && (product?.id ?? null) !== lastId) {
    setLastId(product?.id ?? null);
    setForm({
      sku: product?.sku ?? '',
      name: product?.name ?? '',
      unitPrice: product ? String(Number(product.unitPrice)) : '',
      vat: product ? String(Number(product.defaultVatRate) * 100) : '20',
      stock: product ? String(product.stockQuantity) : '0',
    });
    setError(null);
  }

  const mutation = useMutation({
    mutationFn: () => {
      const body = JSON.stringify({
        sku: form.sku,
        name: form.name,
        unitPrice: Number(form.unitPrice) || 0,
        defaultVatRate: (Number(form.vat) || 0) / 100,
        stockQuantity: Number(form.stock) || 0,
      });
      return isEdit
        ? apiFetch(`/products/${product!.id}`, { method: 'PATCH', body })
        : apiFetch('/products', { method: 'POST', body });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] });
      onClose();
    },
    onError: (e: unknown) => setError(e instanceof Error ? e.message : 'Hata'),
  });

  const set =
    (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Ürünü Düzenle' : 'Yeni Ürün'}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="SKU">
            <Input value={form.sku} onChange={set('sku')} required />
          </Field>
          <Field label="Stok Adedi">
            <Input type="number" min="0" value={form.stock} onChange={set('stock')} />
          </Field>
        </div>
        <Field label="Ürün Adı">
          <Input value={form.name} onChange={set('name')} required />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Birim Fiyat (₺)">
            <Input
              type="number"
              min="0"
              step="0.01"
              value={form.unitPrice}
              onChange={set('unitPrice')}
              required
            />
          </Field>
          <Field label="Standart KDV (%)">
            <Input type="number" min="0" max="100" step="0.01" value={form.vat} onChange={set('vat')} />
          </Field>
        </div>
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
