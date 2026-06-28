/** Decimal string/number → TRY para biçimi */
export const formatMoney = (v: string | number | null | undefined): string =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(Number(v ?? 0));

/** 0–1 kesir → "%10" */
export const formatRate = (v: string | number | null | undefined): string =>
  v == null ? '—' : `%${(Number(v) * 100).toLocaleString('tr-TR')}`;

export const formatDate = (v: string | Date): string =>
  new Date(v).toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });

export const formatDateTime = (v: string | Date): string =>
  new Date(v).toLocaleString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
