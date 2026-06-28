# Teknik Plan ve Mimari Tasarım
## Yeni Nesil Gıda Toptan Dağıtım ve Tahsilat Yönetim Sistemi

> Bu doküman, `FMCG Toptan Dağıtım Yazılımı Analizi.pdf` analiz raporunun
> uygulanabilir teknik plana dönüştürülmüş halidir. Kod yazımı bu plan
> onaylandıktan sonra başlayacaktır.

---

## 1. Teknoloji Yığını (Kesinleşmiş)

| Katman | Teknoloji | Not |
|--------|-----------|-----|
| Monorepo | **pnpm workspaces + Turborepo** | Tek repo, paylaşılan tipler |
| Frontend | **Next.js 15 (App Router)** + React 19 | SSR + PWA |
| UI | **TailwindCSS + Headless UI** | Utility-first, mobile-first, büyük dokunmatik butonlar |
| İstemci veri | **TanStack Query (React Query)** + IndexedDB | Optimistic UI, offline cache (Faz 2) |
| PWA | **Serwist** (next-pwa halefi) | Service Worker, Cache API, Background Sync |
| Backend | **NestJS 11 (TypeScript)** | Modüler: Controller / Service / Provider |
| ORM | **Prisma** | Tip güvenli, migration yönetimi |
| Veritabanı | **PostgreSQL 16** | ACID, NUMERIC, satır kilidi, JSONB |
| Kuyruk | **BullMQ + Redis 7** | Excel içe aktarımı arka planda |
| Kimlik | **JWT** (access) + **HttpOnly cookie** (refresh) + **Argon2** | RBAC |
| Doğrulama | **Zod** (paylaşılan) + class-validator (API DTO) | |
| Test | **Jest** (unit/e2e) | Ledger, fiyat motoru, import senaryoları |
| Altyapı | **Docker + docker-compose** | Lokal: postgres + redis |

---

## 2. Monorepo Klasör Yapısı

```
StokYönetimSistemi/
├── apps/
│   ├── api/                      # NestJS backend
│   │   ├── prisma/
│   │   │   ├── schema.prisma     # Tüm veri modeli (bkz. §3)
│   │   │   ├── migrations/
│   │   │   └── seed.ts           # Hesap planı + ilk admin
│   │   ├── src/
│   │   │   ├── main.ts
│   │   │   ├── app.module.ts
│   │   │   ├── common/           # guards, decorators, filters, interceptors
│   │   │   ├── prisma/           # PrismaService
│   │   │   ├── auth/             # login/refresh/logout, JWT, RBAC
│   │   │   ├── users/            # kullanıcı yönetimi (admin)
│   │   │   ├── customers/        # cari + pricing rules
│   │   │   ├── products/         # ürün katalogu
│   │   │   ├── pricing/          # FİYAT MOTORU (saf hesap servisi)
│   │   │   ├── ledger/           # ÇİFT TARAFLI KAYIT çekirdeği
│   │   │   ├── sales/            # sevkiyat/satış siparişi
│   │   │   ├── finance/          # tahsilat + çek yaşam döngüsü
│   │   │   ├── import/           # BullMQ Excel/CSV içe aktarım
│   │   │   ├── dashboard/        # 3 aylık döngü + özet widget verileri
│   │   │   └── audit/            # işlem logları
│   │   └── test/
│   └── web/                      # Next.js frontend (PWA)
│       ├── public/               # manifest.json, ikonlar, sw
│       └── src/
│           ├── app/              # App Router sayfaları (bkz. §9)
│           ├── components/       # ortak UI bileşenleri
│           ├── features/         # alan bazlı (customers, sales, finance...)
│           ├── lib/              # api client, react-query, idb, auth
│           └── styles/
├── packages/
│   ├── shared/                   # paylaşılan enum + zod şema + tipler
│   ├── tsconfig/                 # ortak tsconfig presetleri
│   └── eslint-config/            # ortak lint kuralları
├── docker-compose.yml            # postgres + redis (lokal geliştirme)
├── turbo.json
├── pnpm-workspace.yaml
├── package.json                  # kök scriptler
├── .env.example
└── docs/
    └── teknik-plan.md            # bu doküman
```

**Karar:** Prisma yalnızca API'de (yalnız o DB'ye dokunuyor). Web ile paylaşılan
şeyler (`Role`, `CheckStatus` gibi enum'lar, DTO tipleri, Zod şemaları)
`packages/shared` içinde tutulur; iki taraf da oradan tüketir.

---

## 3. Veritabanı Şeması (Prisma)

Tüm parasal alanlar `Decimal(19,4)` (asla FLOAT). Tüm oranlar (KDV/iskonto)
**0–1 arası kesir** olarak saklanır (örn. %20 → `0.2000`, %10 → `0.1000`).

```prisma
// ---------- ENUMS ----------
enum Role            { ADMIN  FINANCE  SALES }
enum CheckStatus     { PORTFOYDE  TAHSILDE  TAHSIL_EDILDI  KARSILIKSIZ  IADE }
enum LedgerAccountType { ASSET  LIABILITY  EQUITY  REVENUE  EXPENSE }
enum ReferenceType   { SALES_ORDER  CASH_COLLECTION  CHECK  CHECK_STATUS  ADJUSTMENT }

// ---------- KULLANICILAR ----------
model User {
  id           String   @id @default(uuid()) @db.Uuid
  name         String
  email        String   @unique
  passwordHash String   @map("password_hash")
  role         Role
  isActive     Boolean  @default(true) @map("is_active")
  createdAt    DateTime @default(now()) @map("created_at")
  updatedAt    DateTime @updatedAt @map("updated_at")
  @@map("users")
}

// ---------- CARİ (MÜŞTERİ) ----------
model Customer {
  id           String   @id @default(uuid()) @db.Uuid
  code         String   @unique
  companyName  String   @map("company_name")
  taxOffice    String?  @map("tax_office")
  taxNumber    String?  @map("tax_number")
  phone        String?
  address      String?
  riskLimit    Decimal  @default(0) @db.Decimal(19,4) @map("risk_limit")  // US 1.2
  status       Boolean  @default(true)
  createdAt    DateTime @default(now()) @map("created_at")
  updatedAt    DateTime @updatedAt @map("updated_at")
  pricingRules CustomerPricingRule[]
  salesOrders  SalesOrder[]
  checks       Check[]
  @@index([taxNumber])
  @@map("customers")
}

// ---------- FİYAT KURALLARI (motorun kalbi) ----------
model CustomerPricingRule {
  id                   String   @id @default(uuid()) @db.Uuid
  customerId           String   @map("customer_id") @db.Uuid
  vatRateOverride      Decimal? @db.Decimal(5,4) @map("vat_rate_override")
  discountRateOverride Decimal? @db.Decimal(5,4) @map("discount_rate_override")
  isActive             Boolean  @default(true) @map("is_active")
  createdAt            DateTime @default(now()) @map("created_at")
  customer             Customer @relation(fields: [customerId], references: [id])
  @@index([customerId])
  @@map("customer_pricing_rules")
}

// ---------- ÜRÜNLER ----------
model Product {
  id             String   @id @default(uuid()) @db.Uuid
  sku            String   @unique
  name           String
  unitPrice      Decimal  @db.Decimal(19,4) @map("unit_price")
  defaultVatRate Decimal  @db.Decimal(5,4)  @map("default_vat_rate")
  stockQuantity  Int      @default(0) @map("stock_quantity")
  isActive       Boolean  @default(true) @map("is_active")
  createdAt      DateTime @default(now()) @map("created_at")
  updatedAt      DateTime @updatedAt @map("updated_at")
  orderLines     SalesOrderLine[]
  @@map("products")
}

// ---------- SEVKİYAT / SATIŞ ----------
model SalesOrder {
  id             String   @id @default(uuid()) @db.Uuid
  customerId     String   @map("customer_id") @db.Uuid
  documentDate   DateTime @map("document_date") @db.Date
  quarterCycleId String   @map("quarter_cycle_id")          // "2024-Q1"
  grossAmount    Decimal  @db.Decimal(19,4) @map("gross_amount")     // liste tutarı
  discountAmount Decimal  @db.Decimal(19,4) @map("discount_amount")  // toplam iskonto
  taxAmount      Decimal  @db.Decimal(19,4) @map("tax_amount")       // toplam KDV
  netTotal       Decimal  @db.Decimal(19,4) @map("net_total")        // müşteri borcu
  createdById    String?  @map("created_by_id") @db.Uuid
  createdAt      DateTime @default(now()) @map("created_at")
  customer       Customer @relation(fields: [customerId], references: [id])
  lines          SalesOrderLine[]
  @@index([customerId, quarterCycleId])
  @@map("sales_orders")
}

model SalesOrderLine {
  id                  String   @id @default(uuid()) @db.Uuid
  orderId             String   @map("order_id") @db.Uuid
  productId           String   @map("product_id") @db.Uuid
  quantity            Int
  unitPrice           Decimal  @db.Decimal(19,4) @map("unit_price")          // anlık snapshot
  appliedVatRate      Decimal  @db.Decimal(5,4)  @map("applied_vat_rate")    // uygulanan gerçek oran
  appliedDiscountRate Decimal  @db.Decimal(5,4)  @map("applied_discount_rate")
  lineTotal           Decimal  @db.Decimal(19,4) @map("line_total")
  order               SalesOrder @relation(fields: [orderId], references: [id])
  product             Product    @relation(fields: [productId], references: [id])
  @@index([orderId])
  @@map("sales_order_lines")
}

// ---------- ÇEKLER ----------
model Check {
  id          String      @id @default(uuid()) @db.Uuid
  customerId  String      @map("customer_id") @db.Uuid
  bankName    String      @map("bank_name")
  checkNumber String      @unique @map("check_number")
  dueDate     DateTime    @map("due_date") @db.Date
  amount      Decimal     @db.Decimal(19,4)
  status      CheckStatus @default(PORTFOYDE)
  drawerInfo  String?     @map("drawer_info")   // ciro ile geldiyse asıl borçlu
  createdAt   DateTime    @default(now()) @map("created_at")
  updatedAt   DateTime    @updatedAt @map("updated_at")
  customer    Customer    @relation(fields: [customerId], references: [id])
  @@index([customerId])
  @@index([status])
  @@index([dueDate])
  @@map("checks")
}

// ---------- ÇİFT TARAFLI KAYIT (LEDGER) ----------
model LedgerAccount {
  id      String            @id @default(uuid()) @db.Uuid
  code    String            @unique          // "120", "600"...
  name    String
  type    LedgerAccountType
  entries LedgerEntry[]
  @@map("ledger_accounts")
}

// Bir finansal olay = 1 transaction = N entry (borç toplamı == alacak toplamı)
model LedgerTransaction {
  id            String        @id @default(uuid()) @db.Uuid
  description   String
  referenceType ReferenceType @map("reference_type")
  referenceId   String?       @map("reference_id") @db.Uuid
  createdById   String?       @map("created_by_id") @db.Uuid
  createdAt     DateTime      @default(now()) @map("created_at")
  entries       LedgerEntry[]
  @@index([referenceType, referenceId])
  @@map("ledger_transactions")
}

model LedgerEntry {
  id            String   @id @default(uuid()) @db.Uuid
  transactionId String   @map("transaction_id") @db.Uuid
  accountId     String   @map("account_id") @db.Uuid
  customerId    String?  @map("customer_id") @db.Uuid   // hızlı cari ekstre için (denormalize)
  debitAmount   Decimal  @default(0) @db.Decimal(19,4) @map("debit_amount")
  creditAmount  Decimal  @default(0) @db.Decimal(19,4) @map("credit_amount")
  createdAt     DateTime @default(now()) @map("created_at")
  transaction   LedgerTransaction @relation(fields: [transactionId], references: [id])
  account       LedgerAccount     @relation(fields: [accountId], references: [id])
  @@index([accountId])
  @@index([customerId])
  @@map("ledger_entries")
}

// ---------- DESTEK TABLOLARI ----------
model AuditLog {
  id         String   @id @default(uuid()) @db.Uuid
  userId     String?  @map("user_id") @db.Uuid
  action     String
  entityType String   @map("entity_type")
  entityId   String?  @map("entity_id")
  metadata   Json?
  ipAddress  String?  @map("ip_address")
  createdAt  DateTime @default(now()) @map("created_at")
  @@index([entityType, entityId])
  @@map("audit_logs")
}

model ImportJob {
  id            String   @id @default(uuid()) @db.Uuid
  type          String                                   // "customers" | "products"
  status        String   @default("PENDING")             // PENDING/PROCESSING/COMPLETED/FAILED
  totalRows     Int      @default(0) @map("total_rows")
  processedRows Int      @default(0) @map("processed_rows")
  insertedCount Int      @default(0) @map("inserted_count")
  updatedCount  Int      @default(0) @map("updated_count")
  skippedCount  Int      @default(0) @map("skipped_count")
  errorLog      Json?    @map("error_log")
  createdById   String?  @map("created_by_id") @db.Uuid
  createdAt     DateTime @default(now()) @map("created_at")
  @@map("import_jobs")
}
```

**Analiz raporuna eklediğim 4 tasarım kararı** (onayını bekliyor — bkz. §13):
1. `ledger_transactions` üst tablosu (raporda yoktu) — her transaction'ın
   borç=alacak bütünlüğünü tek yerde garanti eder.
2. `ledger_entries.customer_id` denormalize alanı — cari ekstresini (US 1.3)
   tek sorguda, hızlı çekmek için.
3. KDV'yi ayrı `391 Hesaplanan KDV` hesabında izlemek (raporun basit örneği
   KDV'yi ayırmıyordu; müşavir çıktısı için ayırmak daha doğru).
4. `import_jobs` ve `audit_logs` tabloları — ilerleme takibi ve denetim için.

---

## 4. Çift Taraflı Kayıt (Ledger) Tasarımı

### Hesap Planı (seed ile yüklenir)

| Kod | Ad | Tip |
|-----|-----|-----|
| 100 | Kasa | ASSET |
| 101 | Alınan Çekler – Portföy | ASSET |
| 102 | Alınan Çekler – Tahsildeki | ASSET |
| 120 | Müşteri Cari Alacakları | ASSET |
| 391 | Hesaplanan KDV | LIABILITY |
| 600 | Toptan Satış Gelirleri | REVENUE |
| 657 | Karşılıksız Çek / Şüpheli Alacak | EXPENSE *(ops.)* |

### Olay → Kayıt Kuralları (her satır: borç toplamı == alacak toplamı)

| Olay | Borç (Debit) | Alacak (Credit) |
|------|--------------|-----------------|
| **Sevkiyat/Satış** | 120 Müşteri Cari = `netTotal` | 600 Satış = `matrah`, 391 KDV = `taxAmount` |
| **Nakit tahsilat** | 100 Kasa = tutar | 120 Müşteri Cari = tutar |
| **Çek alındı** | 101 Portföy = tutar | 120 Müşteri Cari = tutar |
| **Çek tahsile verildi** | 102 Tahsildeki = tutar | 101 Portföy = tutar |
| **Çek tahsil edildi** | 100 Kasa = tutar | 102 Tahsildeki = tutar |
| **Çek karşılıksız** | 120 Müşteri Cari = tutar | 101/102 Çekler = tutar *(borç geri yüklenir)* |

> `matrah = grossAmount − discountAmount`, `netTotal = matrah + taxAmount`.

### `LedgerService.postTransaction()` — çekirdek
- Tüm yazımlar **tek `prisma.$transaction` (interactive)** içinde.
- Yazmadan önce **assertion**: `Σ debit === Σ credit`, değilse `throw` → ROLLBACK.
- Eşzamanlı tahsilatta yarış durumunu önlemek için ilgili cari satırına
  **`SELECT ... FOR UPDATE`** (raw) ile kilit alınır.
- Tablo **append-only**: kayıt asla silinmez/güncellenmez; düzeltme = ters kayıt.
- Müşteri bakiyesi = `Σ(debit) − Σ(credit)` (120 hesabı, o customer_id için) →
  hiçbir yerde "bakiye kolonu" tutulmaz.

---

## 5. Fiyatlandırma Motoru (`PricingService`)

Saf, yan etkisiz hesap fonksiyonu (kolay test edilir):

```
calculateLine(product, rule, quantity):
  discountRate = rule?.isActive ? (rule.discountRateOverride ?? 0) : 0
  vatRate      = rule?.isActive ? (rule.vatRateOverride ?? product.defaultVatRate)
                                : product.defaultVatRate
  base     = product.unitPrice * quantity
  discount = base * discountRate
  matrah   = base - discount
  vat      = matrah * vatRate
  lineTotal = matrah + vat
  → { unitPrice, appliedDiscountRate, appliedVatRate, discount, matrah, vat, lineTotal }
```

- Uygulanan oranlar `sales_order_lines`'a **kalıcı** yazılır → kural sonradan
  değişse bile geçmiş belge tutarı bozulmaz.
- **BDD Senaryo 1** (KDV %0 + iskonto %10) ve **Senaryo 2** (kuralsız müşteri)
  birim testi olarak yazılır; CI'da zorunlu geçer.

---

## 6. Üç Aylık Tahsilat Döngüsü

- `quarterCycleId`, `documentDate`'ten türetilir (`"2024-Q1"`).
- Çeyrek **vade tarihi** = çeyreği izleyen ayın **5'i** (Q1 → 5 Nisan).
- Bir çeyreğin açık bakiyesi: o çeyreğin sevkiyat toplamı − tahsilatlar.
- **Tahsilat→çeyrek eşlemesi: FIFO** (en eski çeyrekten kapatılır) — onay bekliyor (§13).
- Dashboard: kapanmış çeyrekleri, vade tarihi ve açık tutarla "Vadesi Yaklaşan
  Tahsilat" listesinde gösterir. Yeni çeyrek (Q2) bu tutara **karışmaz**
  (BDD Senaryo 3).

---

## 7. Kimlik Doğrulama ve RBAC

- **Argon2** ile parola hash'leme (tuzlu).
- **Access token** (~15 dk, JWT, `Authorization: Bearer`) + **Refresh token**
  (~7 gün, **HttpOnly + Secure + SameSite cookie**) → XSS'e dayanıklı.
- NestJS `JwtAuthGuard` + `RolesGuard` + `@Roles(...)` dekoratörü; yetki kontrolü
  **her endpoint'te sunucu tarafında**. Yetkisiz → `403` + audit log.
- Frontend: role göre menü/buton **tamamen gizlenir** (sadece disable değil).

### Rol–Yetki Matrisi (özet)

| Alan | ADMIN | FINANCE | SALES |
|------|:-----:|:-------:|:-----:|
| Dashboard (finansal özet) | ✅ | kısmi | ❌ |
| Cari CRUD + Excel import | ✅ | görüntüle | seç |
| Fiyat/iskonto kuralı yaz | ✅ | ❌ | ❌ |
| Sevkiyat/satış oluştur | ✅ | ✅ | ✅ |
| Tahsilat + çek girişi | ✅ | ✅ | ❌ |
| Çek statü değiştir | ✅ | ✅ | ❌ |
| Kullanıcı yönetimi + audit log | ✅ | ❌ | ❌ |

---

## 8. Excel / CSV İçe Aktarım (BullMQ)

1. Yükleme endpoint'i dosyayı alır → `import_jobs` kaydı açar → işi kuyruğa atar.
2. Worker dosyayı satır satır işler (`exceljs`), doğrular,
   **vergi no / cari kod** üzerinden **UPSERT** yapar.
3. İlerleme `import_jobs` üzerinden polling ile (Faz 2'de WebSocket) bildirilir.
4. Sonuç: "X eklendi, Y güncellendi, Z atlandı" + indirilebilir hata logu.
5. **BDD Senaryo 4**: 50 satır → 3 mükerrer atlanır, 47 eklenir.

---

## 9. Frontend Sayfaları (Next.js App Router)

| Rota | Sayfa | Ana içerik |
|------|-------|-----------|
| `/login` | Giriş | — |
| `/dashboard` | Yönetici Paneli | Açık hesap, portföy çek toplamı, 3 aylık vade + çek vade widget'ları |
| `/customers` | Cari Listesi | Arama, filtre, "Excel'den Yükle" modalı |
| `/customers/[id]` | Müşteri Detayı | Sol: bilgi + fiyat/iskonto kuralı · Sağ: kronolojik ekstre |
| `/products` | Ürün Katalogu | Liste + Excel import |
| `/sales/new` | Satış/Sevkiyat | POS benzeri, büyük butonlu sepet, anlık fiyat hesabı |
| `/finance/collections` | Tahsilat Formu | Nakit / Çek seçimi |
| `/finance/checks` | Çek Portföyü | Kanban veya satır içi DataGrid statü geçişi |

- TailwindCSS + Headless UI, mobile-first, yüksek kontrast, büyük tipografi.
- TanStack Query ile veri + optimistic UI.
- PWA: Sprint 1–3'te kurulabilir kabuk; tam offline yazma+sync **Faz 2 (Sprint 4)**.

---

## 10. Lokal Geliştirme Altyapısı (docker-compose)

```yaml
services:
  postgres:   # postgres:16, port 5432, volume kalıcı
  redis:      # redis:7,    port 6379
```
API ve web lokalde `pnpm dev` ile; Postgres+Redis Docker'da. Üretimde tümü
Docker imajı → DigitalOcean App Platform / Render / AWS ECS.

---

## 11. İşlevsel Olmayan Gereksinimler (özet kontrol listesi)

- [x] Para `NUMERIC(19,4)` · [x] ACID transaction · [x] `FOR UPDATE` satır kilidi
- [x] HTTPS/TLS · [x] Argon2 · [x] JWT + HttpOnly refresh · [x] endpoint RBAC + 403 log
- [x] Append-only ledger · [x] Excel import arka planda (event loop bloklamaz)
- [x] Mobile-first, büyük dokunmatik UI · [ ] PWA tam offline (Faz 2)

---

## 12. Sprint 1 — Somut Görev Listesi

> Hedef: Veri modeli çekirdeği + güvenlik + Excel aktarımı (Analiz §8, Sprint 1)

1. Monorepo iskeleti: pnpm workspace, Turborepo, ortak tsconfig/eslint/prettier, git init.
2. `docker-compose.yml` (postgres 16 + redis 7), `.env.example`.
3. `apps/api`: NestJS init, Prisma init, **§3 şeması**, ilk migration.
4. `prisma/seed.ts`: hesap planı (§4) + ilk ADMIN kullanıcı.
5. **Ledger modülü**: `LedgerService.postTransaction()` + borç=alacak assertion + birim testleri.
6. **Auth modülü**: register/login/refresh/logout, JWT, `JwtAuthGuard`, `RolesGuard`, `@Roles`.
7. **Users modülü**: admin kullanıcı oluşturma/listeleme.
8. **Customers modülü**: CRUD + `customer_pricing_rules` + risk limiti.
9. **Import modülü**: BullMQ + `exceljs` UPSERT + ilerleme + **Senaryo 4 testi**.
10. `packages/shared`: enum'lar + Zod DTO şemaları.
11. `apps/web`: Next.js + Tailwind init, `/login`, `/customers` (liste + import modalı), `/customers/[id]` (temel).

**Sprint 1 biterken çalışan testler:** ledger borç=alacak · fiyat motoru (Senaryo 1–2) · import mükerrer (Senaryo 4).

---

## 13. Onayını Bekleyen Açık Kararlar

1. **Stok yönetimi kapsamı.** Klasör adı "StokYönetimSistemi" ve rapor satışta
   "stoğu düş" diyor; ama tedarikçi/alım süreci kapsam dışı. Önerim: satışta stok
   **düşülür**, stok **girişi** ürün import'u/manuel düzenleme ile yapılır. Tamam mı?
2. **KDV ayrı hesap (391).** Raporun basit örneğinden farklı; müşavir çıktısı için
   doğru olan bu. Onaylıyor musun?
3. **`ledger_transactions` üst tablosu + `ledger_entries.customer_id`** ekleri. Onay?
4. **Tahsilat→çeyrek eşlemesi FIFO.** En eski çeyrekten kapatma mantığı uygun mu?
5. **İlk admin bilgisi.** Giriş kullanıcı adı iledir (e-posta değil). Seed: kullanıcı adı `admin`,
   parola `admin` (üretimde değiştirilmeli).

> Bu 5 kararı onayladığında (veya düzelttiğinde) Sprint 1 kodlamasına başlıyorum.
