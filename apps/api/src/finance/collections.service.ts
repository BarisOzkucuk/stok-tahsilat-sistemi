import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ACCOUNT_CODES, CashCollectionDto, CheckReceiveDto, ReferenceType } from '@stok/shared';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';

@Injectable()
export class CollectionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
  ) {}

  /** Nakit tahsilat: Dr 100 Kasa / Cr 120 Müşteri — cari borç düşer (US 4.2). */
  async cashCollection(dto: CashCollectionDto, userId?: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.ledger.lockCustomerRow(dto.customerId, tx);
      const customer = await tx.customer.findUnique({ where: { id: dto.customerId } });
      if (!customer) {
        throw new NotFoundException('Müşteri bulunamadı');
      }

      const transactionId = await this.ledger.postTransaction(
        {
          description: `Nakit tahsilat: ${customer.companyName}`,
          referenceType: ReferenceType.CASH_COLLECTION,
          createdById: userId,
          legs: [
            { accountCode: ACCOUNT_CODES.KASA, debit: dto.amount },
            { accountCode: ACCOUNT_CODES.MUSTERI_CARI, credit: dto.amount, customerId: dto.customerId },
          ],
        },
        tx,
      );

      const openBalance = await this.ledger.getCustomerOpenBalance(dto.customerId, tx);
      return { transactionId, openBalance };
    });
  }

  /** Çek alımı: Check (PORTFOYDE) + Dr 101 Portföy / Cr 120 Müşteri — cari borç düşer (US 4.3). */
  async receiveCheck(dto: CheckReceiveDto, userId?: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.ledger.lockCustomerRow(dto.customerId, tx);
      const customer = await tx.customer.findUnique({ where: { id: dto.customerId } });
      if (!customer) {
        throw new NotFoundException('Müşteri bulunamadı');
      }

      const dup = await tx.check.findUnique({ where: { checkNumber: dto.checkNumber } });
      if (dup) {
        throw new ConflictException('Bu çek numarası zaten kayıtlı');
      }

      const check = await tx.check.create({
        data: {
          customerId: dto.customerId,
          bankName: dto.bankName,
          checkNumber: dto.checkNumber,
          dueDate: new Date(dto.dueDate),
          amount: dto.amount,
          drawerInfo: dto.drawerInfo ?? null,
          status: 'PORTFOYDE',
        },
      });

      await this.ledger.postTransaction(
        {
          description: `Çek alındı: ${dto.checkNumber} (${customer.companyName})`,
          referenceType: ReferenceType.CHECK,
          referenceId: check.id,
          createdById: userId,
          legs: [
            { accountCode: ACCOUNT_CODES.CEK_PORTFOY, debit: dto.amount },
            { accountCode: ACCOUNT_CODES.MUSTERI_CARI, credit: dto.amount, customerId: dto.customerId },
          ],
        },
        tx,
      );

      return check;
    });
  }
}
