import { LedgerAccountType } from './enums';

/**
 * Hesap planı kodları. Seed bu kodlarla ledger_accounts kayıtlarını oluşturur;
 * servisler kayıt atarken bu sabitleri kullanır (sihirli string yok).
 */
export const ACCOUNT_CODES = {
  KASA: '100',
  CEK_PORTFOY: '101',
  CEK_TAHSILDE: '102',
  MUSTERI_CARI: '120',
  HESAPLANAN_KDV: '391',
  SATIS_GELIRI: '600',
  KARSILIKSIZ_CEK: '657',
} as const;

export type AccountCode = (typeof ACCOUNT_CODES)[keyof typeof ACCOUNT_CODES];

export interface ChartAccount {
  code: AccountCode;
  name: string;
  type: LedgerAccountType;
}

/** Seed'de yüklenecek standart hesap planı */
export const CHART_OF_ACCOUNTS: ChartAccount[] = [
  { code: ACCOUNT_CODES.KASA, name: 'Kasa', type: LedgerAccountType.ASSET },
  { code: ACCOUNT_CODES.CEK_PORTFOY, name: 'Alınan Çekler - Portföy', type: LedgerAccountType.ASSET },
  { code: ACCOUNT_CODES.CEK_TAHSILDE, name: 'Alınan Çekler - Tahsildeki', type: LedgerAccountType.ASSET },
  { code: ACCOUNT_CODES.MUSTERI_CARI, name: 'Müşteri Cari Alacakları', type: LedgerAccountType.ASSET },
  { code: ACCOUNT_CODES.HESAPLANAN_KDV, name: 'Hesaplanan KDV', type: LedgerAccountType.LIABILITY },
  { code: ACCOUNT_CODES.SATIS_GELIRI, name: 'Toptan Satış Gelirleri', type: LedgerAccountType.REVENUE },
  { code: ACCOUNT_CODES.KARSILIKSIZ_CEK, name: 'Karşılıksız Çek / Şüpheli Alacak', type: LedgerAccountType.EXPENSE },
];
