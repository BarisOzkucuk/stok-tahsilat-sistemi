import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ACCOUNT_CODES, CreateSalesOrderDto, ReferenceType } from '@stok/shared';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService, LedgerLeg } from '../ledger/ledger.service';
import { PricingService } from '../pricing/pricing.service';
import { ZERO } from '../common/money';
import { toQuarterCycleId } from '../common/quarter';

@Injectable()
export class SalesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly pricing: PricingService,
  ) {}

  /**
   * Sevkiyat/satış — TEK atomik transaction:
   *  1) cari satırını kilitle (FOR UPDATE)
   *  2) fiyat motoruyla satırları hesapla (uygulanan oranları snapshot'la)
   *  3) SalesOrder + satırları oluştur
   *  4) stokları düş
   *  5) ledger'a Dr 120 / Cr 600 / Cr 391 işle (Σborç=Σalacak)
   * Herhangi bir hata → tüm işlem ROLLBACK (yetim veri oluşmaz).
   */
  async createOrder(dto: CreateSalesOrderDto, userId?: string) {
    const documentDate = dto.documentDate ? new Date(dto.documentDate) : new Date();
    if (Number.isNaN(documentDate.getTime())) {
      throw new BadRequestException('Geçersiz belge tarihi');
    }
    const quarterCycleId = toQuarterCycleId(documentDate);

    return this.prisma.$transaction(async (tx) => {
      await this.ledger.lockCustomerRow(dto.customerId, tx);

      const customer = await tx.customer.findUnique({ where: { id: dto.customerId } });
      if (!customer) {
        throw new NotFoundException('Müşteri bulunamadı');
      }

      const rule = await tx.customerPricingRule.findFirst({
        where: { customerId: dto.customerId, isActive: true },
      });
      const productIds = dto.items.map((i) => i.productId);
      // Stok yarış durumunu önlemek için ürün satırlarını kilitle (FOR UPDATE)
      for (const pid of productIds) {
        await tx.$queryRaw`SELECT id FROM products WHERE id = ${pid}::uuid FOR UPDATE`;
      }
      const products = await tx.product.findMany({ where: { id: { in: productIds } } });
      const pmap = new Map(products.map((p) => [p.id, p]));

      let gross = ZERO;
      let discount = ZERO;
      let tax = ZERO;
      let net = ZERO;
      const lineCreates: Prisma.SalesOrderLineCreateWithoutOrderInput[] = [];

      for (const item of dto.items) {
        const p = pmap.get(item.productId);
        if (!p) {
          throw new BadRequestException(`Ürün bulunamadı: ${item.productId}`);
        }
        if (p.stockQuantity < item.quantity) {
          throw new BadRequestException(
            `Yetersiz stok: ${p.name} (mevcut ${p.stockQuantity}, istenen ${item.quantity})`,
          );
        }
        const line = this.pricing.calculateLine(p, rule, item.quantity);
        gross = gross.plus(line.base);
        discount = discount.plus(line.discountAmount);
        tax = tax.plus(line.vatAmount);
        net = net.plus(line.lineTotal);

        lineCreates.push({
          product: { connect: { id: p.id } },
          quantity: item.quantity,
          unitPrice: line.unitPrice,
          appliedVatRate: line.appliedVatRate,
          appliedDiscountRate: line.appliedDiscountRate,
          lineTotal: line.lineTotal,
        });

        await tx.product.update({
          where: { id: p.id },
          data: { stockQuantity: { decrement: item.quantity } },
        });
      }

      const matrah = gross.minus(discount);

      const order = await tx.salesOrder.create({
        data: {
          customerId: dto.customerId,
          documentDate,
          quarterCycleId,
          grossAmount: gross,
          discountAmount: discount,
          taxAmount: tax,
          netTotal: net,
          createdById: userId ?? null,
          lines: { create: lineCreates },
        },
        include: { lines: true },
      });

      // Ledger: Dr 120 Müşteri = net  |  Cr 600 Satış = matrah  |  Cr 391 KDV = tax
      const legs: LedgerLeg[] = [
        { accountCode: ACCOUNT_CODES.MUSTERI_CARI, debit: net, customerId: dto.customerId },
        { accountCode: ACCOUNT_CODES.SATIS_GELIRI, credit: matrah },
      ];
      if (tax.gt(0)) {
        legs.push({ accountCode: ACCOUNT_CODES.HESAPLANAN_KDV, credit: tax });
      }

      await this.ledger.postTransaction(
        {
          description: `Sevkiyat: ${customer.companyName} (${quarterCycleId})`,
          referenceType: ReferenceType.SALES_ORDER,
          referenceId: order.id,
          createdById: userId,
          legs,
        },
        tx,
      );

      return order;
    });
  }

  list(customerId?: string) {
    return this.prisma.salesOrder.findMany({
      where: customerId ? { customerId } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { customer: { select: { code: true, companyName: true } } },
    });
  }
}
