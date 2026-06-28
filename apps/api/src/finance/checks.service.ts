import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ACCOUNT_CODES, CheckStatus, ReferenceType } from '@stok/shared';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService, LedgerLeg } from '../ledger/ledger.service';

const CLOSED_STATUSES: string[] = [
  CheckStatus.TAHSIL_EDILDI,
  CheckStatus.KARSILIKSIZ,
  CheckStatus.IADE,
];

@Injectable()
export class ChecksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
  ) {}

  list(status?: string) {
    return this.prisma.check.findMany({
      where: status ? { status: status as CheckStatus } : undefined,
      orderBy: { dueDate: 'asc' },
      include: { customer: { select: { code: true, companyName: true } } },
    });
  }

  /** Statü geçişi + ilgili ledger kaydı (US 4.4). Kapanmış çek değiştirilemez. */
  async updateStatus(id: string, toStatus: string, userId?: string) {
    return this.prisma.$transaction(async (tx) => {
      const check = await tx.check.findUnique({ where: { id } });
      if (!check) {
        throw new NotFoundException('Çek bulunamadı');
      }
      if (CLOSED_STATUSES.includes(check.status)) {
        throw new BadRequestException(`Çek '${check.status}' durumunda; statüsü değiştirilemez`);
      }

      const legs = this.transitionLegs(check.status, toStatus, check.amount, check.customerId);
      await this.ledger.postTransaction(
        {
          description: `Çek ${check.checkNumber}: ${check.status} → ${toStatus}`,
          referenceType: ReferenceType.CHECK_STATUS,
          referenceId: check.id,
          createdById: userId,
          legs,
        },
        tx,
      );

      return tx.check.update({ where: { id }, data: { status: toStatus as CheckStatus } });
    });
  }

  /**
   * Geçişe göre ledger satırları:
   *  PORTFOYDE→TAHSILDE:      Dr 102 / Cr 101
   *  →TAHSIL_EDILDI:          Dr 100 / Cr (mevcut: 101 veya 102)
   *  →KARSILIKSIZ | →IADE:    Dr 120 (borç geri) / Cr (mevcut) — ters kayıt
   */
  private transitionLegs(
    from: string,
    to: string,
    amount: Prisma.Decimal,
    customerId: string,
  ): LedgerLeg[] {
    const currentAcc =
      from === CheckStatus.PORTFOYDE ? ACCOUNT_CODES.CEK_PORTFOY : ACCOUNT_CODES.CEK_TAHSILDE;

    if (to === CheckStatus.TAHSILDE) {
      if (from !== CheckStatus.PORTFOYDE) {
        throw new BadRequestException('Sadece portföydeki çek tahsile verilebilir');
      }
      return [
        { accountCode: ACCOUNT_CODES.CEK_TAHSILDE, debit: amount },
        { accountCode: ACCOUNT_CODES.CEK_PORTFOY, credit: amount },
      ];
    }

    if (to === CheckStatus.TAHSIL_EDILDI) {
      return [
        { accountCode: ACCOUNT_CODES.KASA, debit: amount },
        { accountCode: currentAcc, credit: amount },
      ];
    }

    if (to === CheckStatus.KARSILIKSIZ || to === CheckStatus.IADE) {
      return [
        { accountCode: ACCOUNT_CODES.MUSTERI_CARI, debit: amount, customerId },
        { accountCode: currentAcc, credit: amount },
      ];
    }

    throw new BadRequestException(`Geçersiz statü geçişi: ${from} → ${to}`);
  }
}
