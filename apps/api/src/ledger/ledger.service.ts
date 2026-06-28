import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ACCOUNT_CODES, ReferenceType } from '@stok/shared';
import { PrismaService } from '../prisma/prisma.service';
import { D, ZERO } from '../common/money';

/** Tek bir muhasebe satırı (bir hesaba borç VEYA alacak) */
export interface LedgerLeg {
  accountCode: string;
  debit?: Prisma.Decimal.Value;
  credit?: Prisma.Decimal.Value;
  /** Cari hesap (120) satırlarında müşteri referansı — hızlı ekstre için */
  customerId?: string;
}

export interface PostTransactionInput {
  description: string;
  referenceType: ReferenceType;
  referenceId?: string;
  createdById?: string;
  legs: LedgerLeg[];
}

type DbClient = Prisma.TransactionClient | PrismaService;

/**
 * Çift taraflı kayıt (double-entry ledger) çekirdeği.
 * MUTLAK KURAL: her transaction'da Σ borç === Σ alacak. Kayıtlar append-only.
 */
@Injectable()
export class LedgerService {
  private readonly accountIdCache = new Map<string, string>();

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Dengeli bir muhasebe işlemi yazar. `tx` verilirse o transaction'a katılır
   * (örn. satış kaydı + stok düşümü ile aynı atomik blok), verilmezse kendi
   * transaction'ını açar.
   */
  async postTransaction(input: PostTransactionInput, tx?: Prisma.TransactionClient): Promise<string> {
    const { legs } = input;
    if (!legs || legs.length < 2) {
      throw new BadRequestException('Bir ledger işlemi en az 2 satır içermelidir.');
    }

    let totalDebit = ZERO;
    let totalCredit = ZERO;
    for (const leg of legs) {
      const debit = D(leg.debit ?? 0);
      const credit = D(leg.credit ?? 0);
      if (debit.lt(0) || credit.lt(0)) {
        throw new BadRequestException('Borç/alacak tutarları negatif olamaz.');
      }
      if (debit.gt(0) && credit.gt(0)) {
        throw new BadRequestException('Bir satır hem borç hem alacak içeremez.');
      }
      totalDebit = totalDebit.plus(debit);
      totalCredit = totalCredit.plus(credit);
    }

    if (!totalDebit.equals(totalCredit)) {
      throw new BadRequestException(
        `Çift taraflı kayıt dengesiz: borç=${totalDebit.toString()} alacak=${totalCredit.toString()}`,
      );
    }
    if (totalDebit.equals(ZERO)) {
      throw new BadRequestException('Sıfır tutarlı ledger işlemi oluşturulamaz.');
    }

    const run = async (client: Prisma.TransactionClient): Promise<string> => {
      const transaction = await client.ledgerTransaction.create({
        data: {
          description: input.description,
          referenceType: input.referenceType,
          referenceId: input.referenceId ?? null,
          createdById: input.createdById ?? null,
        },
      });

      const entriesData: Prisma.LedgerEntryCreateManyInput[] = [];
      for (const leg of legs) {
        const accountId = await this.getAccountId(leg.accountCode, client);
        entriesData.push({
          transactionId: transaction.id,
          accountId,
          customerId: leg.customerId ?? null,
          debitAmount: D(leg.debit ?? 0),
          creditAmount: D(leg.credit ?? 0),
        });
      }
      await client.ledgerEntry.createMany({ data: entriesData });
      return transaction.id;
    };

    if (tx) return run(tx);
    return this.prisma.$transaction((client) => run(client));
  }

  /** Hesap kodundan id çözer (statik tablo olduğu için cache'lenir). */
  async getAccountId(code: string, client: DbClient = this.prisma): Promise<string> {
    const cached = this.accountIdCache.get(code);
    if (cached) return cached;
    const account = await client.ledgerAccount.findUnique({ where: { code } });
    if (!account) {
      throw new BadRequestException(
        `Hesap planında '${code}' kodlu hesap yok. 'prisma db seed' çalıştırıldı mı?`,
      );
    }
    this.accountIdCache.set(code, account.id);
    return account.id;
  }

  /** Müşterinin açık hesap (120) bakiyesi = Σ borç − Σ alacak. Pozitif = borçlu. */
  async getCustomerOpenBalance(customerId: string, client: DbClient = this.prisma): Promise<Prisma.Decimal> {
    const accountId = await this.getAccountId(ACCOUNT_CODES.MUSTERI_CARI, client);
    const agg = await client.ledgerEntry.aggregate({
      where: { customerId, accountId },
      _sum: { debitAmount: true, creditAmount: true },
    });
    const debit = agg._sum.debitAmount ?? ZERO;
    const credit = agg._sum.creditAmount ?? ZERO;
    return new Prisma.Decimal(debit).minus(credit);
  }

  /** Eşzamanlı tahsilatta yarış durumunu önlemek için cari satırını kilitler. */
  async lockCustomerRow(customerId: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.$queryRaw`SELECT id FROM customers WHERE id = ${customerId}::uuid FOR UPDATE`;
  }
}
