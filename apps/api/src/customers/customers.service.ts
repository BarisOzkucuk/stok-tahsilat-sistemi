import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CreateCustomerDto, PricingRuleDto, UpdateCustomerDto } from '@stok/shared';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
  ) {}

  create(dto: CreateCustomerDto) {
    return this.prisma.customer.create({
      data: {
        code: dto.code,
        companyName: dto.companyName,
        taxOffice: dto.taxOffice ?? null,
        taxNumber: dto.taxNumber ?? null,
        phone: dto.phone ?? null,
        address: dto.address ?? null,
        riskLimit: dto.riskLimit ?? 0,
      },
    });
  }

  findAll(search?: string) {
    const where: Prisma.CustomerWhereInput | undefined = search
      ? {
          OR: [
            { companyName: { contains: search, mode: 'insensitive' } },
            { code: { contains: search, mode: 'insensitive' } },
            { taxNumber: { contains: search } },
          ],
        }
      : undefined;

    return this.prisma.customer.findMany({
      where,
      orderBy: { companyName: 'asc' },
      take: 200,
    });
  }

  /** Müşteri detayı: aktif fiyat kuralı + açık bakiye + son hareketler (cari ekstre). */
  async findOne(id: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { id },
      include: { pricingRules: { where: { isActive: true }, take: 1 } },
    });
    if (!customer) {
      throw new NotFoundException('Müşteri bulunamadı');
    }

    const openBalance = await this.ledger.getCustomerOpenBalance(id);
    const recentEntries = await this.prisma.ledgerEntry.findMany({
      where: { customerId: id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { account: true, transaction: true },
    });

    return {
      ...customer,
      activePricingRule: customer.pricingRules[0] ?? null,
      openBalance,
      recentEntries,
    };
  }

  async update(id: string, dto: UpdateCustomerDto) {
    await this.ensureExists(id);
    return this.prisma.customer.update({ where: { id }, data: dto });
  }

  /** Yeni kural ekler, öncekini pasifleştirir (geçmiş korunur). */
  async setPricingRule(id: string, dto: PricingRuleDto) {
    await this.ensureExists(id);
    await this.prisma.customerPricingRule.updateMany({
      where: { customerId: id, isActive: true },
      data: { isActive: false },
    });
    return this.prisma.customerPricingRule.create({
      data: {
        customerId: id,
        vatRateOverride: dto.vatRateOverride ?? null,
        discountRateOverride: dto.discountRateOverride ?? null,
        isActive: dto.isActive ?? true,
      },
    });
  }

  /** Cari sil — yalnızca işlem geçmişi (satış/çek/ledger) yoksa. Fiyat kuralları cascade silinir. */
  async remove(id: string) {
    await this.ensureExists(id);
    const [sales, checks, ledger] = await Promise.all([
      this.prisma.salesOrder.count({ where: { customerId: id } }),
      this.prisma.check.count({ where: { customerId: id } }),
      this.prisma.ledgerEntry.count({ where: { customerId: id } }),
    ]);
    if (sales > 0 || checks > 0 || ledger > 0) {
      throw new ConflictException(
        'Bu carinin işlem geçmişi (satış/çek/hesap hareketi) bulunuyor; silinemez.',
      );
    }
    await this.prisma.customer.delete({ where: { id } });
    return { ok: true };
  }

  private async ensureExists(id: string) {
    const found = await this.prisma.customer.findUnique({ where: { id }, select: { id: true } });
    if (!found) {
      throw new NotFoundException('Müşteri bulunamadı');
    }
  }
}
