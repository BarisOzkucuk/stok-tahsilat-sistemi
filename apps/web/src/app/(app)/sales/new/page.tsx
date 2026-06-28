'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { Button, Card, Field, Spinner } from '@/components/ui';
import { IconPlus } from '@/components/icons';
import { formatMoney, formatRate } from '@/lib/format';

interface Customer {
  id: string;
  code: string;
  companyName: string;
}
interface Product {
  id: string;
  sku: string;
  name: string;
  unitPrice: string;
  stockQuantity: number;
}
interface CartItem {
  productId: string;
  quantity: number;
}
interface QuoteLine {
  productId: string;
  appliedDiscountRate: string;
  appliedVatRate: string;
  lineTotal: string;
}
interface QuoteResponse {
  lines: QuoteLine[];
  totals: { gross: string; discount: string; tax: string; net: string };
  risk: { riskLimit: string; projectedExposure: string; exceeded: boolean };
}

const selectCls =
  'w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100';

export default function NewSalePage() {
  const qc = useQueryClient();
  const [customerId, setCustomerId] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [addProductId, setAddProductId] = useState('');
  const [success, setSuccess] = useState<string | null>(null);

  const { data: customers } = useQuery({
    queryKey: ['customers', ''],
    queryFn: () => apiFetch<Customer[]>('/customers'),
  });
  const { data: products } = useQuery({
    queryKey: ['products', ''],
    queryFn: () => apiFetch<Product[]>('/products'),
  });
  const productMap = useMemo(() => new Map((products ?? []).map((p) => [p.id, p])), [products]);

  const quote = useQuery({
    queryKey: ['quote', customerId, cart],
    queryFn: () =>
      apiFetch<QuoteResponse>('/pricing/quote', {
        method: 'POST',
        body: JSON.stringify({ customerId, items: cart }),
      }),
    enabled: !!customerId && cart.length > 0,
  });

  const addToCart = () => {
    if (!addProductId) return;
    setCart((c) => {
      const found = c.find((i) => i.productId === addProductId);
      if (found)
        return c.map((i) => (i.productId === addProductId ? { ...i, quantity: i.quantity + 1 } : i));
      return [...c, { productId: addProductId, quantity: 1 }];
    });
    setSuccess(null);
  };
  const setQty = (productId: string, delta: number) =>
    setCart((c) =>
      c
        .map((i) => (i.productId === productId ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0),
    );
  const setQtyValue = (productId: string, raw: string) =>
    setCart((c) =>
      c.map((i) => {
        if (i.productId !== productId) return i;
        const n = parseInt(raw, 10);
        return { ...i, quantity: Number.isNaN(n) || n < 1 ? 1 : n };
      }),
    );
  const removeItem = (productId: string) => setCart((c) => c.filter((i) => i.productId !== productId));

  const hasStockIssue = (item: CartItem) => {
    const p = productMap.get(item.productId);
    return p ? item.quantity > p.stockQuantity : false;
  };
  const stockBlocked = cart.some(hasStockIssue);

  const saveMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ netTotal: string }>('/sales', {
        method: 'POST',
        body: JSON.stringify({ customerId, items: cart }),
      }),
    onSuccess: (order) => {
      setSuccess(`Sevkiyat kaydedildi — net tutar ${formatMoney(order.netTotal)}`);
      setCart([]);
      qc.invalidateQueries({ queryKey: ['customer', customerId] });
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
  });

  const totals = quote.data?.totals;
  const risk = quote.data?.risk;
  const lineByProduct = new Map((quote.data?.lines ?? []).map((l) => [l.productId, l]));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Yeni Satış / Sevkiyat</h1>

      {success && (
        <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 font-medium text-green-800">
          {success}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card className="space-y-4">
            <Field label="Müşteri">
              <select
                id="customer-select"
                className={selectCls}
                value={customerId}
                onChange={(e) => {
                  setCustomerId(e.target.value);
                  setSuccess(null);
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

            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Field label="Ürün ekle">
                  <select
                    id="product-select"
                    className={selectCls}
                    value={addProductId}
                    onChange={(e) => setAddProductId(e.target.value)}
                  >
                    <option value="">— Ürün seçin —</option>
                    {products?.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.sku}) — {formatMoney(p.unitPrice)} · stok {p.stockQuantity}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Button id="add-to-cart-btn" type="button" onClick={addToCart} disabled={!addProductId}>
                <IconPlus className="h-4 w-4" />
                Ekle
              </Button>
            </div>
          </Card>

          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Ürün</th>
                    <th className="px-4 py-3 text-center font-medium">Adet</th>
                    <th className="px-4 py-3 text-right font-medium">İskonto</th>
                    <th className="px-4 py-3 text-right font-medium">KDV</th>
                    <th className="px-4 py-3 text-right font-medium">Satır Toplam</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {cart.length > 0 ? (
                    cart.map((item) => {
                      const p = productMap.get(item.productId);
                      const l = lineByProduct.get(item.productId);
                      return (
                        <tr key={item.productId} className="border-t border-slate-100">
                          <td className="px-4 py-3 font-medium">
                            {p?.name ?? '—'}
                            {hasStockIssue(item) && (
                              <div className="text-xs font-normal text-red-600">
                                Stok yetersiz (mevcut {p?.stockQuantity ?? 0})
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => setQty(item.productId, -1)}
                                className="h-9 w-9 rounded-lg border border-slate-300 text-lg font-bold text-slate-600 hover:bg-slate-50"
                              >
                                −
                              </button>
                              <input
                                type="number"
                                min={1}
                                value={item.quantity}
                                onChange={(e) => setQtyValue(item.productId, e.target.value)}
                                className="w-16 rounded-lg border border-slate-300 px-2 py-1.5 text-center font-semibold outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100"
                              />
                              <button
                                onClick={() => setQty(item.productId, 1)}
                                className="h-9 w-9 rounded-lg border border-slate-300 text-lg font-bold text-slate-600 hover:bg-slate-50"
                              >
                                +
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right text-slate-500">
                            {l ? formatRate(l.appliedDiscountRate) : '—'}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-500">
                            {l ? formatRate(l.appliedVatRate) : '—'}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold">
                            {l ? formatMoney(l.lineTotal) : '…'}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => removeItem(item.productId)}
                              className="text-slate-400 hover:text-red-600"
                              aria-label="Kaldır"
                            >
                              ✕
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                        Sepet boş — müşteri seçip ürün ekleyin.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="space-y-3">
            <h2 className="text-lg font-bold tracking-tight">Özet</h2>
            <Row label="Brüt" value={totals ? formatMoney(totals.gross) : '—'} />
            <Row label="İskonto" value={totals ? `− ${formatMoney(totals.discount)}` : '—'} />
            <Row label="KDV" value={totals ? formatMoney(totals.tax) : '—'} />
            <div className="border-t border-slate-200 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-base font-bold">NET TOPLAM</span>
                <span className="text-2xl font-bold tracking-tight text-brand-700">
                  {totals ? formatMoney(totals.net) : '₺0,00'}
                </span>
              </div>
            </div>

            {risk?.exceeded && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                ⚠️ Risk limiti aşılıyor! Limit {formatMoney(risk.riskLimit)}, bu satışla toplam{' '}
                {formatMoney(risk.projectedExposure)}.
              </div>
            )}

            <Button
              type="button"
              className="w-full"
              disabled={!customerId || cart.length === 0 || saveMutation.isPending || stockBlocked}
              onClick={() => saveMutation.mutate()}
            >
              {saveMutation.isPending ? 'Kaydediliyor…' : 'Satışı Kaydet'}
            </Button>
            {stockBlocked && (
              <p className="text-sm text-red-700">
                Sepette stok yetersiz ürün var; satış kaydedilemez.
              </p>
            )}
            {saveMutation.isError && (
              <p className="text-sm text-red-700">
                {saveMutation.error instanceof Error ? saveMutation.error.message : 'Hata'}
              </p>
            )}
            {quote.isFetching && <Spinner label="Hesaplanıyor…" />}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}
