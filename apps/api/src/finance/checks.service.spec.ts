import { Test } from '@nestjs/testing';
import { ACCOUNT_CODES, CheckStatus, ReferenceType } from '@stok/shared';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerModule } from '../ledger/ledger.module';
import { LedgerService } from '../ledger/ledger.service';
import { FinanceModule } from './finance.module';
import { ChecksService } from './checks.service';
import { CollectionsService } from './collections.service';

/** Çek yaşam döngüsü — gerçek DB. Önkoşul: docker + migrate + seed. */
describe('Çek yaşam döngüsü (integration)', () => {
  let prisma: PrismaService;
  let ledger: LedgerService;
  let checks: ChecksService;
  let collections: CollectionsService;
  let customerId: string;
  const txIds: string[] = [];
  const checkIds: string[] = [];
  const stamp = Date.now();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, LedgerModule, FinanceModule],
    }).compile();
    prisma = moduleRef.get(PrismaService);
    ledger = moduleRef.get(LedgerService);
    checks = moduleRef.get(ChecksService);
    collections = moduleRef.get(CollectionsService);
    await prisma.$connect();

    const c = await prisma.customer.create({
      data: { code: `CHK-${stamp}`, companyName: 'Çek Test Müşteri' },
    });
    customerId = c.id;

    // Sahte borç oluştur: Dr 120 1000 / Cr 600 1000
    txIds.push(
      await ledger.postTransaction({
        description: 'test borç',
        referenceType: ReferenceType.SALES_ORDER,
        legs: [
          { accountCode: ACCOUNT_CODES.MUSTERI_CARI, debit: 1000, customerId },
          { accountCode: ACCOUNT_CODES.SATIS_GELIRI, credit: 1000 },
        ],
      }),
    );
  });

  afterAll(async () => {
    await prisma.ledgerEntry.deleteMany({
      where: { transaction: { OR: [{ referenceId: { in: checkIds } }, { id: { in: txIds } }] } },
    });
    await prisma.ledgerTransaction.deleteMany({
      where: { OR: [{ referenceId: { in: checkIds } }, { id: { in: txIds } }] },
    });
    await prisma.check.deleteMany({ where: { customerId } });
    await prisma.customer.delete({ where: { id: customerId } });
    await prisma.$disconnect();
  });

  it('çek alımı borcu sıfırlar; karşılıksız borcu geri yükler (US 4.4)', async () => {
    expect((await ledger.getCustomerOpenBalance(customerId)).toNumber()).toBe(1000);

    const check = await collections.receiveCheck({
      customerId,
      bankName: 'Test Bank',
      checkNumber: `CN-${stamp}-A`,
      dueDate: '2026-09-01',
      amount: 1000,
    });
    checkIds.push(check.id);
    expect(check.status).toBe('PORTFOYDE');
    expect((await ledger.getCustomerOpenBalance(customerId)).toNumber()).toBe(0);

    await checks.updateStatus(check.id, CheckStatus.KARSILIKSIZ);
    expect((await ledger.getCustomerOpenBalance(customerId)).toNumber()).toBe(1000);
  });

  it('portföy → tahsilde → tahsil edildi geçişleri ve kapanmış çek kilidi', async () => {
    const check = await collections.receiveCheck({
      customerId,
      bankName: 'Test Bank',
      checkNumber: `CN-${stamp}-B`,
      dueDate: '2026-09-01',
      amount: 500,
    });
    checkIds.push(check.id);

    expect((await checks.updateStatus(check.id, CheckStatus.TAHSILDE)).status).toBe('TAHSILDE');
    expect((await checks.updateStatus(check.id, CheckStatus.TAHSIL_EDILDI)).status).toBe(
      'TAHSIL_EDILDI',
    );
    await expect(checks.updateStatus(check.id, CheckStatus.TAHSILDE)).rejects.toThrow();
  });
});
