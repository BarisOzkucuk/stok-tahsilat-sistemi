import 'dotenv/config';
import { Prisma, PrismaClient } from '@prisma/client';
import { ACCOUNT_CODES } from '@stok/shared';

const prisma = new PrismaClient();
const D = (v: Prisma.Decimal.Value) => new Prisma.Decimal(v);
const round2 = (d: Prisma.Decimal) => d.toDecimalPlaces(2);
const toQuarter = (d: Date) => `${d.getFullYear()}-Q${Math.floor(d.getMonth() / 3) + 1}`;

interface CustomerSeed {
  code: string;
  companyName: string;
  taxOffice: string;
  taxNumber: string;
  phone: string;
  address: string;
  riskLimit: number;
  rule?: { vat: number | null; disc: number | null };
}

const CUSTOMERS: CustomerSeed[] = [
  { code: 'M-001', companyName: 'Yıldız Marketleri', taxOffice: 'Kadıköy', taxNumber: '1112223334', phone: '0216 555 1001', address: 'Kadıköy, İstanbul', riskLimit: 120000, rule: { vat: 0.1, disc: 0.05 } },
  { code: 'M-002', companyName: 'Güneş Bakkaliyesi', taxOffice: 'Şişli', taxNumber: '2223334445', phone: '0212 555 1002', address: 'Şişli, İstanbul', riskLimit: 40000 },
  { code: 'M-003', companyName: 'Anadolu Toptan Gıda', taxOffice: 'Ümraniye', taxNumber: '3334445556', phone: '0216 555 1003', address: 'Ümraniye, İstanbul', riskLimit: 250000, rule: { vat: 0, disc: 0.08 } },
  { code: 'M-004', companyName: 'Deniz Market', taxOffice: 'Bakırköy', taxNumber: '4445556667', phone: '0212 555 1004', address: 'Bakırköy, İstanbul', riskLimit: 60000 },
  { code: 'M-005', companyName: 'Bereket Şarküteri', taxOffice: 'Üsküdar', taxNumber: '5556667778', phone: '0216 555 1005', address: 'Üsküdar, İstanbul', riskLimit: 35000 },
  { code: 'M-006', companyName: 'Akın Gıda Ltd. Şti.', taxOffice: 'Gebze', taxNumber: '6667778889', phone: '0262 555 1006', address: 'Gebze, Kocaeli', riskLimit: 180000, rule: { vat: null, disc: 0.1 } },
  { code: 'M-007', companyName: 'Pınar Bakkal', taxOffice: 'Beşiktaş', taxNumber: '7778889990', phone: '0212 555 1007', address: 'Beşiktaş, İstanbul', riskLimit: 30000 },
  { code: 'M-008', companyName: 'Mavi Market Zinciri', taxOffice: 'Ataşehir', taxNumber: '8889990001', phone: '0216 555 1008', address: 'Ataşehir, İstanbul', riskLimit: 200000, rule: { vat: 0.1, disc: 0.07 } },
  { code: 'M-009', companyName: 'Has Un Ticaret', taxOffice: 'Konya', taxNumber: '9990001112', phone: '0332 555 1009', address: 'Selçuklu, Konya', riskLimit: 90000 },
  { code: 'M-010', companyName: 'Öztürk Gıda', taxOffice: 'Bursa', taxNumber: '1011121314', phone: '0224 555 1010', address: 'Nilüfer, Bursa', riskLimit: 75000, rule: { vat: 0.01, disc: 0.03 } },
  { code: 'M-011', companyName: 'Çınar Market', taxOffice: 'Maltepe', taxNumber: '1112131415', phone: '0216 555 1011', address: 'Maltepe, İstanbul', riskLimit: 45000 },
  { code: 'M-012', companyName: 'Selin Büfe', taxOffice: 'Kartal', taxNumber: '1213141516', phone: '0216 555 1012', address: 'Kartal, İstanbul', riskLimit: 20000 },
  { code: 'M-013', companyName: 'Kardeşler Toptan', taxOffice: 'Esenyurt', taxNumber: '1314151617', phone: '0212 555 1013', address: 'Esenyurt, İstanbul', riskLimit: 160000, rule: { vat: 0, disc: 0.06 } },
  { code: 'M-014', companyName: 'Ege Gıda Dağıtım', taxOffice: 'İzmir', taxNumber: '1415161718', phone: '0232 555 1014', address: 'Bornova, İzmir', riskLimit: 140000 },
  { code: 'M-015', companyName: 'Doğuş Market', taxOffice: 'Pendik', taxNumber: '1516171819', phone: '0216 555 1015', address: 'Pendik, İstanbul', riskLimit: 55000 },
  { code: 'M-016', companyName: 'Filiz Bakkaliyesi', taxOffice: 'Beykoz', taxNumber: '1617181920', phone: '0216 555 1016', address: 'Beykoz, İstanbul', riskLimit: 25000 },
];

interface ProductSeed {
  sku: string;
  name: string;
  unitPrice: number;
  defaultVatRate: number;
  stockQuantity: number;
}

const PRODUCTS: ProductSeed[] = [
  { sku: 'GID-001', name: 'Ayçiçek Yağı 5L', unitPrice: 320, defaultVatRate: 0.1, stockQuantity: 800 },
  { sku: 'GID-002', name: 'Zeytinyağı 2L', unitPrice: 480, defaultVatRate: 0.1, stockQuantity: 400 },
  { sku: 'GID-003', name: 'Un 50kg', unitPrice: 560, defaultVatRate: 0.01, stockQuantity: 300 },
  { sku: 'GID-004', name: 'Toz Şeker 50kg', unitPrice: 1450, defaultVatRate: 0.01, stockQuantity: 250 },
  { sku: 'GID-005', name: 'Çay 1kg', unitPrice: 220, defaultVatRate: 0.1, stockQuantity: 700 },
  { sku: 'GID-006', name: 'Pirinç 5kg', unitPrice: 340, defaultVatRate: 0.01, stockQuantity: 500 },
  { sku: 'GID-007', name: 'Makarna 500g (20li koli)', unitPrice: 190, defaultVatRate: 0.01, stockQuantity: 900 },
  { sku: 'GID-008', name: 'Salça 830g', unitPrice: 75, defaultVatRate: 0.1, stockQuantity: 1200 },
  { sku: 'GID-009', name: 'Bisküvi (24lü kutu)', unitPrice: 260, defaultVatRate: 0.1, stockQuantity: 650 },
  { sku: 'GID-010', name: 'Çikolata Gofret (24lü)', unitPrice: 300, defaultVatRate: 0.1, stockQuantity: 600 },
  { sku: 'ICE-001', name: 'Su 1.5L (6lı)', unitPrice: 45, defaultVatRate: 0.1, stockQuantity: 2000 },
  { sku: 'ICE-002', name: 'Kola 2.5L', unitPrice: 65, defaultVatRate: 0.2, stockQuantity: 1500 },
  { sku: 'ICE-003', name: 'Maden Suyu (24lü)', unitPrice: 180, defaultVatRate: 0.1, stockQuantity: 800 },
  { sku: 'ICE-004', name: 'Meyve Suyu 1L (12li)', unitPrice: 240, defaultVatRate: 0.1, stockQuantity: 500 },
  { sku: 'SUT-001', name: 'Süt 1L (12li)', unitPrice: 210, defaultVatRate: 0.01, stockQuantity: 700 },
  { sku: 'SUT-002', name: 'Yoğurt 1kg', unitPrice: 70, defaultVatRate: 0.01, stockQuantity: 600 },
  { sku: 'SUT-003', name: 'Beyaz Peynir 1kg', unitPrice: 180, defaultVatRate: 0.01, stockQuantity: 400 },
  { sku: 'TMZ-001', name: 'Çamaşır Deterjanı 5kg', unitPrice: 280, defaultVatRate: 0.2, stockQuantity: 450 },
  { sku: 'TMZ-002', name: 'Bulaşık Deterjanı 4L', unitPrice: 160, defaultVatRate: 0.2, stockQuantity: 500 },
  { sku: 'TMZ-003', name: 'Çamaşır Suyu 4L', unitPrice: 90, defaultVatRate: 0.2, stockQuantity: 600 },
  { sku: 'TMZ-004', name: 'Tuvalet Kağıdı 32li', unitPrice: 230, defaultVatRate: 0.2, stockQuantity: 550 },
  { sku: 'TMZ-005', name: 'Kağıt Havlu 12li', unitPrice: 195, defaultVatRate: 0.2, stockQuantity: 500 },
  { sku: 'KIS-001', name: 'Sıvı Sabun 5L', unitPrice: 140, defaultVatRate: 0.2, stockQuantity: 400 },
  { sku: 'KIS-002', name: 'Diş Macunu (12li)', unitPrice: 250, defaultVatRate: 0.2, stockQuantity: 350 },
];

interface PlanStep {
  code: string;
  sales: { date: string; items: { sku: string; qty: number }[] }[];
  cash?: { date: string; amount: number };
  check?: { date: string; bank: string; no: string; due: string; amount: number; status?: 'PORTFOYDE' | 'TAHSILDE' };
}

const PLAN: PlanStep[] = [
  {
    code: 'M-001',
    sales: [
      { date: '2026-02-07', items: [{ sku: 'GID-001', qty: 20 }, { sku: 'GID-005', qty: 15 }, { sku: 'ICE-001', qty: 40 }] },
      { date: '2026-03-14', items: [{ sku: 'GID-008', qty: 30 }, { sku: 'GID-009', qty: 10 }] },
      { date: '2026-05-09', items: [{ sku: 'ICE-002', qty: 25 }] },
    ],
    cash: { date: '2026-04-05', amount: 15000 },
  },
  {
    code: 'M-002',
    sales: [{ date: '2026-02-19', items: [{ sku: 'GID-007', qty: 12 }, { sku: 'GID-006', qty: 8 }] }],
    check: { date: '2026-03-02', bank: 'Ziraat Bankası', no: 'DEMO-1001', due: '2026-08-15', amount: 6000 },
  },
  {
    code: 'M-003',
    sales: [
      { date: '2026-02-11', items: [{ sku: 'GID-003', qty: 40 }, { sku: 'GID-004', qty: 20 }] },
      { date: '2026-03-28', items: [{ sku: 'GID-006', qty: 60 }, { sku: 'SUT-001', qty: 30 }] },
    ],
    check: { date: '2026-04-05', bank: 'İş Bankası', no: 'DEMO-1002', due: '2026-09-20', amount: 40000, status: 'TAHSILDE' },
  },
  {
    code: 'M-004',
    sales: [{ date: '2026-03-09', items: [{ sku: 'TMZ-001', qty: 15 }, { sku: 'TMZ-004', qty: 10 }] }],
  },
  {
    code: 'M-005',
    sales: [{ date: '2026-02-25', items: [{ sku: 'SUT-003', qty: 25 }, { sku: 'SUT-002', qty: 20 }] }],
    cash: { date: '2026-04-06', amount: 3000 },
  },
  {
    code: 'M-006',
    sales: [
      { date: '2026-02-03', items: [{ sku: 'GID-001', qty: 50 }, { sku: 'GID-002', qty: 20 }] },
      { date: '2026-05-15', items: [{ sku: 'ICE-001', qty: 80 }] },
    ],
    check: { date: '2026-03-30', bank: 'Garanti BBVA', no: 'DEMO-1003', due: '2026-07-31', amount: 25000 },
  },
  {
    code: 'M-007',
    sales: [{ date: '2026-03-18', items: [{ sku: 'GID-009', qty: 8 }, { sku: 'GID-010', qty: 6 }] }],
  },
  {
    code: 'M-008',
    sales: [
      { date: '2026-02-14', items: [{ sku: 'ICE-002', qty: 40 }, { sku: 'ICE-001', qty: 60 }, { sku: 'GID-005', qty: 25 }] },
      { date: '2026-03-21', items: [{ sku: 'TMZ-002', qty: 30 }] },
    ],
    cash: { date: '2026-04-05', amount: 20000 },
  },
  {
    code: 'M-009',
    sales: [{ date: '2026-03-05', items: [{ sku: 'GID-003', qty: 30 }] }],
    check: { date: '2026-04-04', bank: 'Yapı Kredi', no: 'DEMO-1004', due: '2026-08-10', amount: 16800 },
  },
  {
    code: 'M-010',
    sales: [{ date: '2026-02-28', items: [{ sku: 'GID-004', qty: 15 }, { sku: 'GID-006', qty: 20 }] }],
  },
];

async function main() {
  const accounts = await prisma.ledgerAccount.findMany();
  const accId = (code: string) => {
    const a = accounts.find((x) => x.code === code);
    if (!a) throw new Error(`Hesap planında yok: ${code}. Önce seed çalıştırın.`);
    return a.id;
  };

  // Ürünler (idempotent)
  const productBySku: Record<string, { id: string; unitPrice: Prisma.Decimal; defaultVatRate: Prisma.Decimal }> = {};
  for (const p of PRODUCTS) {
    const prod = await prisma.product.upsert({
      where: { sku: p.sku },
      update: { name: p.name, unitPrice: p.unitPrice, defaultVatRate: p.defaultVatRate },
      create: { sku: p.sku, name: p.name, unitPrice: p.unitPrice, defaultVatRate: p.defaultVatRate, stockQuantity: p.stockQuantity },
    });
    productBySku[p.sku] = prod;
  }
  console.log(`✓ ${PRODUCTS.length} ürün hazır`);

  // Cariler + kurallar (idempotent)
  const custByCode: Record<string, { id: string; companyName: string }> = {};
  for (const c of CUSTOMERS) {
    const cust = await prisma.customer.upsert({
      where: { code: c.code },
      update: { companyName: c.companyName, taxOffice: c.taxOffice, taxNumber: c.taxNumber, phone: c.phone, address: c.address, riskLimit: c.riskLimit },
      create: { code: c.code, companyName: c.companyName, taxOffice: c.taxOffice, taxNumber: c.taxNumber, phone: c.phone, address: c.address, riskLimit: c.riskLimit },
    });
    custByCode[c.code] = cust;
    if (c.rule) {
      const existing = await prisma.customerPricingRule.findFirst({ where: { customerId: cust.id } });
      if (!existing) {
        await prisma.customerPricingRule.create({
          data: { customerId: cust.id, vatRateOverride: c.rule.vat, discountRateOverride: c.rule.disc, isActive: true },
        });
      }
    }
  }
  console.log(`✓ ${CUSTOMERS.length} cari hazır`);

  type Leg = { code: string; debit?: number | Prisma.Decimal; credit?: number | Prisma.Decimal; customerId?: string };
  async function post(desc: string, refType: string, refId: string | null, legs: Leg[], createdAt: Date) {
    let dr = D(0);
    let cr = D(0);
    for (const l of legs) {
      dr = dr.plus(D(l.debit ?? 0));
      cr = cr.plus(D(l.credit ?? 0));
    }
    if (!dr.equals(cr)) throw new Error(`Dengesiz demo kaydı: ${desc}`);
    const tx = await prisma.ledgerTransaction.create({
      data: { description: desc, referenceType: refType as never, referenceId: refId, createdAt },
    });
    for (const l of legs) {
      await prisma.ledgerEntry.create({
        data: {
          transactionId: tx.id,
          accountId: accId(l.code),
          customerId: l.customerId ?? null,
          debitAmount: D(l.debit ?? 0),
          creditAmount: D(l.credit ?? 0),
          createdAt,
        },
      });
    }
  }

  function priceLine(product: { unitPrice: Prisma.Decimal; defaultVatRate: Prisma.Decimal }, rule: { vatRateOverride: Prisma.Decimal | null; discountRateOverride: Prisma.Decimal | null } | null, qty: number) {
    const discRate = rule?.discountRateOverride != null ? D(rule.discountRateOverride) : D(0);
    const vatRate = rule?.vatRateOverride != null ? D(rule.vatRateOverride) : D(product.defaultVatRate);
    const base = round2(D(product.unitPrice).times(qty));
    const disc = round2(base.times(discRate));
    const matrah = base.minus(disc);
    const vat = round2(matrah.times(vatRate));
    return { base, disc, matrah, vat, lineTotal: matrah.plus(vat), vatRate, discRate };
  }

  async function createSale(cust: { id: string; companyName: string }, items: { sku: string; qty: number }[], date: Date) {
    const rule = await prisma.customerPricingRule.findFirst({ where: { customerId: cust.id, isActive: true } });
    let gross = D(0);
    let disc = D(0);
    let tax = D(0);
    let net = D(0);
    const lines: Prisma.SalesOrderLineCreateWithoutOrderInput[] = [];
    for (const it of items) {
      const p = productBySku[it.sku];
      const l = priceLine(p, rule, it.qty);
      gross = gross.plus(l.base);
      disc = disc.plus(l.disc);
      tax = tax.plus(l.vat);
      net = net.plus(l.lineTotal);
      lines.push({
        product: { connect: { id: p.id } },
        quantity: it.qty,
        unitPrice: D(p.unitPrice),
        appliedVatRate: l.vatRate,
        appliedDiscountRate: l.discRate,
        lineTotal: l.lineTotal,
      });
      await prisma.product.update({ where: { id: p.id }, data: { stockQuantity: { decrement: it.qty } } });
    }
    const quarter = toQuarter(date);
    const order = await prisma.salesOrder.create({
      data: { customerId: cust.id, documentDate: date, quarterCycleId: quarter, grossAmount: gross, discountAmount: disc, taxAmount: tax, netTotal: net, createdAt: date, lines: { create: lines } },
    });
    const legs: Leg[] = [
      { code: ACCOUNT_CODES.MUSTERI_CARI, debit: net, customerId: cust.id },
      { code: ACCOUNT_CODES.SATIS_GELIRI, credit: gross.minus(disc) },
    ];
    if (tax.gt(0)) legs.push({ code: ACCOUNT_CODES.HESAPLANAN_KDV, credit: tax });
    await post(`Sevkiyat: ${cust.companyName} (${quarter})`, 'SALES_ORDER', order.id, legs, date);
  }

  let activity = 0;
  for (const step of PLAN) {
    const cust = custByCode[step.code];
    const existing = await prisma.ledgerEntry.count({ where: { customerId: cust.id } });
    if (existing > 0) continue; // zaten işlenmiş — idempotent

    for (const s of step.sales) await createSale(cust, s.items, new Date(s.date));

    if (step.cash) {
      await post(
        `Nakit tahsilat: ${cust.companyName}`,
        'CASH_COLLECTION',
        null,
        [
          { code: ACCOUNT_CODES.KASA, debit: step.cash.amount },
          { code: ACCOUNT_CODES.MUSTERI_CARI, credit: step.cash.amount, customerId: cust.id },
        ],
        new Date(step.cash.date),
      );
    }

    if (step.check) {
      const ch = step.check;
      const date = new Date(ch.date);
      const check = await prisma.check.create({
        data: { customerId: cust.id, bankName: ch.bank, checkNumber: ch.no, dueDate: new Date(ch.due), amount: ch.amount, status: 'PORTFOYDE', createdAt: date },
      });
      await post(
        `Çek alındı: ${ch.no} (${cust.companyName})`,
        'CHECK',
        check.id,
        [
          { code: ACCOUNT_CODES.CEK_PORTFOY, debit: ch.amount },
          { code: ACCOUNT_CODES.MUSTERI_CARI, credit: ch.amount, customerId: cust.id },
        ],
        date,
      );
      if (ch.status === 'TAHSILDE') {
        await prisma.check.update({ where: { id: check.id }, data: { status: 'TAHSILDE' } });
        await post(
          `Çek tahsile verildi: ${ch.no}`,
          'CHECK_STATUS',
          check.id,
          [
            { code: ACCOUNT_CODES.CEK_TAHSILDE, debit: ch.amount },
            { code: ACCOUNT_CODES.CEK_PORTFOY, credit: ch.amount },
          ],
          date,
        );
      }
    }
    activity++;
  }
  console.log(`✓ ${activity} müşteri için satış/tahsilat/çek hareketi üretildi`);
  console.log('🌱 Demo veri tamam');
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error('Demo hatası:', e);
    await prisma.$disconnect();
    process.exit(1);
  });
