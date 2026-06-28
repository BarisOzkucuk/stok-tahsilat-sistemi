import { PrismaService } from '../prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { PricingService } from './pricing.service';

/**
 * Saf birim testleri — DB gerekmez (calculateLine yan etkisizdir).
 * Kabul kriterleri: docs/teknik-plan.md §12, Senaryo 1 ve 2.
 */
describe('PricingService.calculateLine', () => {
  const service = new PricingService(
    undefined as unknown as PrismaService,
    undefined as unknown as LedgerService,
  );
  const product = { unitPrice: 1000, defaultVatRate: 0.2 }; // 1.000 TL, %20 KDV

  it('Senaryo 1: müşteri kuralı (KDV %0, iskonto %10) ürün varsayılanını ezer', () => {
    const line = service.calculateLine(
      product,
      { vatRateOverride: 0, discountRateOverride: 0.1 },
      1,
    );
    expect(line.base.toNumber()).toBe(1000);
    expect(line.discountAmount.toNumber()).toBe(100);
    expect(line.matrah.toNumber()).toBe(900);
    expect(line.vatAmount.toNumber()).toBe(0); // %0 KDV uygulanmalı, %20 yok sayılmalı
    expect(line.lineTotal.toNumber()).toBe(900);
  });

  it('Senaryo 2: kural yoksa ürünün standart değerleri kullanılır', () => {
    const line = service.calculateLine(product, null, 1);
    expect(line.discountAmount.toNumber()).toBe(0);
    expect(line.matrah.toNumber()).toBe(1000);
    expect(line.vatAmount.toNumber()).toBe(200);
    expect(line.lineTotal.toNumber()).toBe(1200);
  });

  it('miktar ile çarpım doğru (3 adet, kurallı)', () => {
    const line = service.calculateLine(
      product,
      { vatRateOverride: 0, discountRateOverride: 0.1 },
      3,
    );
    expect(line.base.toNumber()).toBe(3000);
    expect(line.discountAmount.toNumber()).toBe(300);
    expect(line.lineTotal.toNumber()).toBe(2700);
  });

  it('sadece iskonto kuralı varsa KDV ürün varsayılanından gelir', () => {
    const line = service.calculateLine(
      product,
      { vatRateOverride: null, discountRateOverride: 0.1 },
      1,
    );
    expect(line.matrah.toNumber()).toBe(900);
    expect(line.appliedVatRate.toNumber()).toBe(0.2);
    expect(line.vatAmount.toNumber()).toBe(180);
    expect(line.lineTotal.toNumber()).toBe(1080);
  });

  it('geçersiz miktar reddedilir', () => {
    expect(() => service.calculateLine(product, null, 0)).toThrow();
    expect(() => service.calculateLine(product, null, -2)).toThrow();
  });
});
