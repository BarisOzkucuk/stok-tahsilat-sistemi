import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ACCOUNT_CODES } from '@stok/shared';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { ZERO } from '../common/money';
import { quarterDueDate, quarterEndDate } from '../common/quarter';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
  ) {}

  async summary(now: Date = new Date()) {
    const acc120 = await this.ledger.getAccountId(ACCOUNT_CODES.MUSTERI_CARI);

    // Toplam açık alacak = Σ borç − Σ alacak (120 hesabı)
    const recAgg = await this.prisma.ledgerEntry.aggregate({
      where: { accountId: acc120 },
      _sum: { debitAmount: true, creditAmount: true },
    });
    const totalReceivables = new Prisma.Decimal(recAgg._sum.debitAmount ?? 0).minus(
      recAgg._sum.creditAmount ?? 0,
    );

    // Portföydeki (tahsil edilmemiş) çekler
    const checksAgg = await this.prisma.check.aggregate({
      where: { status: { in: ['PORTFOYDE', 'TAHSILDE'] } },
      _sum: { amount: true },
    });
    const portfolioChecks = checksAgg._sum.amount ?? ZERO;

    const upcomingChecks = await this.prisma.check.findMany({
      where: { status: { in: ['PORTFOYDE', 'TAHSILDE'] } },
      orderBy: { dueDate: 'asc' },
      take: 10,
      include: { customer: { select: { companyName: true } } },
    });

    const quarterAlerts = await this.computeQuarterAlerts(acc120, now);

    return { totalReceivables, portfolioChecks, upcomingChecks, quarterAlerts };
  }

  /**
   * 3 aylık tahsilat uyarıları (US 4.1).
   * Müşteri bazında satışları çeyreklere böler, tahsilatları (120 alacak girişleri)
   * FIFO ile en eski çeyrekten kapatır; kapanmış (dönem bitmiş) ve bakiyesi olan
   * çeyrekleri vade tarihiyle (sonraki ayın 5'i) uyarı olarak döner.
   */
  private async computeQuarterAlerts(acc120: string, now: Date) {
    const sales = await this.prisma.salesOrder.groupBy({
      by: ['customerId', 'quarterCycleId'],
      _sum: { netTotal: true },
    });
    const credits = await this.prisma.ledgerEntry.groupBy({
      by: ['customerId'],
      where: { accountId: acc120, creditAmount: { gt: 0 } },
      _sum: { creditAmount: true },
    });
    const creditMap = new Map(credits.map((c) => [c.customerId ?? '', c._sum.creditAmount ?? ZERO]));

    const byCustomer = new Map<string, { quarter: string; total: Prisma.Decimal }[]>();
    for (const s of sales) {
      const arr = byCustomer.get(s.customerId) ?? [];
      arr.push({ quarter: s.quarterCycleId, total: new Prisma.Decimal(s._sum.netTotal ?? 0) });
      byCustomer.set(s.customerId, arr);
    }

    const customers = await this.prisma.customer.findMany({
      where: { id: { in: [...byCustomer.keys()] } },
      select: { id: true, companyName: true },
    });
    const cmap = new Map(customers.map((c) => [c.id, c.companyName]));

    const alerts: {
      customerId: string;
      customerName: string;
      quarter: string;
      outstanding: string;
      dueDate: string;
    }[] = [];

    for (const [customerId, quarters] of byCustomer) {
      quarters.sort((a, b) => a.quarter.localeCompare(b.quarter));
      let remaining = new Prisma.Decimal(creditMap.get(customerId) ?? 0);

      for (const q of quarters) {
        let outstanding = q.total;
        if (remaining.gt(0)) {
          const applied = remaining.gt(outstanding) ? outstanding : remaining;
          outstanding = outstanding.minus(applied);
          remaining = remaining.minus(applied);
        }
        if (outstanding.gt(0) && quarterEndDate(q.quarter) < now) {
          alerts.push({
            customerId,
            customerName: cmap.get(customerId) ?? '',
            quarter: q.quarter,
            outstanding: outstanding.toString(),
            dueDate: quarterDueDate(q.quarter),
          });
        }
      }
    }

    alerts.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    return alerts;
  }
}
