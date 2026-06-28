import { Test } from '@nestjs/testing';
import { ACCOUNT_CODES, ReferenceType } from '@stok/shared';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerModule } from './ledger.module';
import { LedgerService } from './ledger.service';

/**
 * Entegrasyon testi — gerçek PostgreSQL'e (docker) bağlanır.
 * Önkoşul: `docker compose up -d` + `prisma migrate` + `prisma db seed`.
 */
describe('LedgerService (integration)', () => {
  let ledger: LedgerService;
  let prisma: PrismaService;
  let customerId: string;
  const createdTxIds: string[] = [];
  const code = `TEST-${Date.now()}`;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, LedgerModule],
    }).compile();

    prisma = moduleRef.get(PrismaService);
    ledger = moduleRef.get(LedgerService);
    await prisma.$connect();

    const customer = await prisma.customer.create({
      data: { code, companyName: 'Test Müşteri A' },
    });
    customerId = customer.id;
  });

  afterAll(async () => {
    if (createdTxIds.length) {
      await prisma.ledgerEntry.deleteMany({ where: { transactionId: { in: createdTxIds } } });
      await prisma.ledgerTransaction.deleteMany({ where: { id: { in: createdTxIds } } });
    }
    if (customerId) {
      await prisma.ledgerEntry.deleteMany({ where: { customerId } });
      await prisma.customer.delete({ where: { id: customerId } });
    }
    await prisma.$disconnect();
  });

  it('dengesiz kaydı (borç≠alacak) reddeder', async () => {
    await expect(
      ledger.postTransaction({
        description: 'dengesiz',
        referenceType: ReferenceType.ADJUSTMENT,
        legs: [
          { accountCode: ACCOUNT_CODES.MUSTERI_CARI, debit: 100, customerId },
          { accountCode: ACCOUNT_CODES.SATIS_GELIRI, credit: 90 },
        ],
      }),
    ).rejects.toThrow(/dengesiz/i);
  });

  it('satış (Dr 120 / Cr 600) cari borcu artırır', async () => {
    const txId = await ledger.postTransaction({
      description: 'Sevkiyat 10.000',
      referenceType: ReferenceType.SALES_ORDER,
      legs: [
        { accountCode: ACCOUNT_CODES.MUSTERI_CARI, debit: 10000, customerId },
        { accountCode: ACCOUNT_CODES.SATIS_GELIRI, credit: 10000 },
      ],
    });
    createdTxIds.push(txId);

    const balance = await ledger.getCustomerOpenBalance(customerId);
    expect(balance.toNumber()).toBe(10000);
  });

  it('çek alımı (Dr 101 / Cr 120) cari borcu sıfırlar', async () => {
    const txId = await ledger.postTransaction({
      description: 'Çek alındı 10.000',
      referenceType: ReferenceType.CHECK,
      legs: [
        { accountCode: ACCOUNT_CODES.CEK_PORTFOY, debit: 10000 },
        { accountCode: ACCOUNT_CODES.MUSTERI_CARI, credit: 10000, customerId },
      ],
    });
    createdTxIds.push(txId);

    const balance = await ledger.getCustomerOpenBalance(customerId);
    expect(balance.toNumber()).toBe(0);
  });
});
