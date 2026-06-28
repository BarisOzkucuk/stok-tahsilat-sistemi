import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { D, ZERO } from '../common/money';

/** Para tutarlarını kuruşa (2 hane) yuvarlar. */
const round2 = (d: Prisma.Decimal): Prisma.Decimal => d.toDecimalPlaces(2);

export interface ProductLike {
  unitPrice: Prisma.Decimal.Value;
  defaultVatRate: Prisma.Decimal.Value;
}

export interface RuleLike {
  vatRateOverride: Prisma.Decimal.Value | null;
  discountRateOverride: Prisma.Decimal.Value | null;
}

export interface PricedLine {
  unitPrice: Prisma.Decimal;
  quantity: number;
  appliedDiscountRate: Prisma.Decimal;
  appliedVatRate: Prisma.Decimal;
  base: Prisma.Decimal;
  discountAmount: Prisma.Decimal;
  matrah: Prisma.Decimal;
  vatAmount: Prisma.Decimal;
  lineTotal: Prisma.Decimal;
}

/**
 * Dinamik fiyatlandırma motoru.
 * Kural varsa ürünün varsayılan KDV/iskontosunu EZER; yoksa varsayılanı kullanır.
 * KRİTİK: vatRateOverride = 0 geçerli bir kuraldır (KDV muafiyeti) — `!= null` ile kontrol edilir,
 * `if (override)` ile DEĞİL (aksi halde %0 yanlışlıkla yok sayılırdı).
 */
@Injectable()
export class PricingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
  ) {}

  calculateLine(product: ProductLike, rule: RuleLike | null, quantity: number): PricedLine {
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new BadRequestException('Miktar pozitif bir tam sayı olmalı');
    }

    const discountRate =
      rule && rule.discountRateOverride != null ? D(rule.discountRateOverride) : ZERO;
    const vatRate =
      rule && rule.vatRateOverride != null ? D(rule.vatRateOverride) : D(product.defaultVatRate);

    const unitPrice = D(product.unitPrice);
    const base = round2(unitPrice.times(quantity));
    const discountAmount = round2(base.times(discountRate));
    const matrah = base.minus(discountAmount);
    const vatAmount = round2(matrah.times(vatRate));
    const lineTotal = matrah.plus(vatAmount);

    return {
      unitPrice,
      quantity,
      appliedDiscountRate: discountRate,
      appliedVatRate: vatRate,
      base,
      discountAmount,
      matrah,
      vatAmount,
      lineTotal,
    };
  }

  /** Sepet önizlemesi: müşterinin aktif kuralını uygular + risk limiti durumunu döner (US 1.2). */
  async quote(customerId: string, items: { productId: string; quantity: number }[]) {
    const rule = await this.prisma.customerPricingRule.findFirst({
      where: { customerId, isActive: true },
    });
    const products = await this.prisma.product.findMany({
      where: { id: { in: items.map((i) => i.productId) } },
    });
    const map = new Map(products.map((p) => [p.id, p]));

    const lines = items.map((i) => {
      const p = map.get(i.productId);
      if (!p) {
        throw new BadRequestException(`Ürün bulunamadı: ${i.productId}`);
      }
      const line = this.calculateLine(p, rule, i.quantity);
      return { productId: p.id, sku: p.sku, name: p.name, ...line };
    });

    const totals = lines.reduce(
      (acc, l) => ({
        gross: acc.gross.plus(l.base),
        discount: acc.discount.plus(l.discountAmount),
        tax: acc.tax.plus(l.vatAmount),
        net: acc.net.plus(l.lineTotal),
      }),
      { gross: ZERO, discount: ZERO, tax: ZERO, net: ZERO },
    );

    const risk = await this.computeRisk(customerId, totals.net);

    return { customerId, appliedRule: rule, lines, totals, risk };
  }

  /** Açık hesap borcu + portföydeki (tahsil edilmemiş) çekler + bu sipariş > risk limiti? */
  private async computeRisk(customerId: string, orderNet: Prisma.Decimal) {
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      select: { riskLimit: true },
    });
    const openBalance = await this.ledger.getCustomerOpenBalance(customerId);
    const checksAgg = await this.prisma.check.aggregate({
      where: { customerId, status: { in: ['PORTFOYDE', 'TAHSILDE'] } },
      _sum: { amount: true },
    });
    const checksTotal = checksAgg._sum.amount ?? ZERO;

    const currentExposure = new Prisma.Decimal(openBalance).plus(checksTotal);
    const projectedExposure = currentExposure.plus(orderNet);
    const riskLimit = customer?.riskLimit ?? ZERO;
    const exceeded =
      new Prisma.Decimal(riskLimit).gt(0) && projectedExposure.gt(new Prisma.Decimal(riskLimit));

    return { riskLimit, currentExposure, projectedExposure, exceeded };
  }
}
