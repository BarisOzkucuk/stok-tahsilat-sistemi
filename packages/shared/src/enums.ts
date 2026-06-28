/**
 * Paylaşılan enum'lar. Prisma'nın ürettiği string-union tipleriyle YAPISAL olarak
 * uyumlu olsun diye `const object + union type` deseniyle tanımlanır (TS enum değil).
 * Böylece prisma değerleri ↔ shared değerleri karşılıklı atanabilir, cast gerekmez.
 */

export const Role = {
  ADMIN: 'ADMIN',
  FINANCE: 'FINANCE',
  SALES: 'SALES',
} as const;
export type Role = (typeof Role)[keyof typeof Role];

/** Çek yaşam döngüsü statüleri */
export const CheckStatus = {
  PORTFOYDE: 'PORTFOYDE',
  TAHSILDE: 'TAHSILDE',
  TAHSIL_EDILDI: 'TAHSIL_EDILDI',
  KARSILIKSIZ: 'KARSILIKSIZ',
  IADE: 'IADE',
} as const;
export type CheckStatus = (typeof CheckStatus)[keyof typeof CheckStatus];

export const LedgerAccountType = {
  ASSET: 'ASSET',
  LIABILITY: 'LIABILITY',
  EQUITY: 'EQUITY',
  REVENUE: 'REVENUE',
  EXPENSE: 'EXPENSE',
} as const;
export type LedgerAccountType = (typeof LedgerAccountType)[keyof typeof LedgerAccountType];

/** Bir ledger transaction'ının kaynağı */
export const ReferenceType = {
  SALES_ORDER: 'SALES_ORDER',
  CASH_COLLECTION: 'CASH_COLLECTION',
  CHECK: 'CHECK',
  CHECK_STATUS: 'CHECK_STATUS',
  ADJUSTMENT: 'ADJUSTMENT',
} as const;
export type ReferenceType = (typeof ReferenceType)[keyof typeof ReferenceType];
