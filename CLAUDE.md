# CLAUDE.md — Proje Master Prompt

Bu dosya, bu repoda çalışan her AI asistanının (ve geliştiricinin) **uyması zorunlu**
bağlam ve kuralları içerir. Her oturumda otomatik yüklenir. Detaylı tasarım:
[docs/teknik-plan.md](docs/teknik-plan.md). Kaynak analiz: `FMCG Toptan Dağıtım Yazılımı Analizi.pdf`.

---

## 1. Proje Nedir

**Yeni Nesil Gıda Toptan Dağıtım ve Tahsilat Yönetim Sistemi.** FMCG toptan gıda
dağıtımı yapan, tek şubeli işletmeler için **operasyonel** sevkiyat + tahsilat
platformu. Odak: hız, sıfır-hatalı müşteriye özel fiyatlandırma, "3 aylık tahsilat
döngüsü" ve çek yaşam döngüsü. Karmaşık ERP değil; sahadaki personelin ve işletme
sahibinin günlük işini kolaylaştıran sade bir araç.

## 2. KESİNLİKLE KAPSAM DIŞI (scope creep'i engelle)

Bunları **asla** yapma, önerme, kodlama:
- Resmi muhasebe: yevmiye/büyük defter/mizan, e-Fatura/e-Arşiv, GİB entegrasyonu,
  KDV beyannamesi, BA-BS. → Bunlar **mali müşavirin** işi; sistem ona sadece temiz
  Excel/CSV çıktısı verir.
- Online ödeme/Sanal POS (iyzico, Stripe, PayTR...). Mimari açık bırakılır ama
  bu fazda kodlanmaz.
- Tedarikçiye **çek çıkışı/ciro etme**. Sistem yalnızca müşteriden **alınan** çekleri
  ve tahsilatı izler.

## 3. MUTLAK KURALLAR (asla ihlal etme)

Bunlar pazarlık konusu değildir — finansal bütünlüğün temelidir:

1. **Para = `Decimal(19,4)`**. Asla `Float`/`number` ile para tutma/hesaplama.
2. **Çift taraflı kayıt (double-entry ledger).** Her finansal olay `ledger_entries`'e
   **append-only** yazılır. Kayıt **asla silinmez/güncellenmez**; düzeltme = **ters kayıt**.
3. **Her işlemde Σ borç === Σ alacak.** `LedgerService.postTransaction()` yazmadan önce
   bunu assert eder; eşit değilse `throw` → ROLLBACK.
4. **Bakiye hiçbir tabloda kolon olarak tutulmaz.** Daima `ledger_entries`'ten
   (Σ debit − Σ credit) hesaplanır.
5. **Tüm finansal yazımlar tek `prisma.$transaction` (interactive) içinde** (ACID).
   Cari satırına yarış durumuna karşı **`SELECT ... FOR UPDATE`** kilidi alınır.
6. **Yetkilendirme her endpoint'te sunucu tarafında.** Frontend'de gizleme sadece UX;
   gerçek kontrol backend guard'da. Yetkisiz erişim → `403` + audit log.
7. **Oranlar 0–1 kesir** olarak saklanır (%20 → `0.2000`). UI'da %'ye çevrilir.
8. **Fiyat motoru çıktısı kalıcıdır.** Uygulanan KDV/iskonto oranları
   `sales_order_lines`'a yazılır; kural sonradan değişse bile geçmiş belge bozulmaz.
9. **Parola** Argon2 ile hash'lenir. Refresh token **HttpOnly+Secure cookie**.

## 4. Teknoloji Yığını

- **Monorepo:** pnpm workspaces + Turborepo
- **Backend:** `apps/api` — NestJS 11 (TS) + Prisma + PostgreSQL 16 + BullMQ/Redis 7
- **Frontend:** `apps/web` — Next.js 15 (App Router) + React 19 + TailwindCSS + Headless UI
  + TanStack Query; PWA (Serwist) — tam offline Faz 2
- **Paylaşılan:** `packages/shared` — enum'lar + Zod şemaları + tipler
- **Doğrulama:** API'de class-validator/Zod; web'de Zod (paylaşılan)
- **Test:** Jest. **BDD senaryoları (Senaryo 1–4, bkz. plan) CI'da zorunlu geçer.**

Klasör yapısının tamamı: [docs/teknik-plan.md §2](docs/teknik-plan.md).

## 5. Domain Sözlüğü

- **Cari (customer):** Müşteri kartı. Bakiye burada tutulmaz, ledger'dan gelir.
- **Risk limiti:** Açık hesap borcu + portföydeki çekler bu limiti aşarsa satışta uyarı.
- **Çeyrek döngü (`quarterCycleId`):** `"2024-Q1"`. Borç çeyreklik birikir; vade =
  çeyreği izleyen ayın **5'i** (Q1 → 5 Nisan). Yeni çeyrek borcu eski uyarıya karışmaz.
- **Çek statüleri:** `PORTFOYDE → TAHSILDE → TAHSIL_EDILDI` veya `KARSILIKSIZ`/`IADE`.
  Karşılıksızda işlem ters çevrilir, tutar müşteri borcuna geri eklenir.
- **matrah** = grossAmount − discountAmount · **netTotal** = matrah + taxAmount.

## 6. Ledger Olay → Kayıt Hızlı Referansı

Her satırda borç toplamı = alacak toplamı:

| Olay | Borç | Alacak |
|------|------|--------|
| Sevkiyat/Satış | 120 Müşteri = netTotal | 600 Satış = matrah · 391 KDV = taxAmount |
| Nakit tahsilat | 100 Kasa | 120 Müşteri |
| Çek alındı | 101 Portföy | 120 Müşteri |
| Çek tahsile verildi | 102 Tahsildeki | 101 Portföy |
| Çek tahsil edildi | 100 Kasa | 102 Tahsildeki |
| Çek karşılıksız | 120 Müşteri | 101/102 Çekler |

## 7. Kodlama Standartları

- **TypeScript strict.** `any`'den kaçın; tipleri `packages/shared`'tan paylaş.
- **NestJS:** her alan kendi modülünde (Controller ince, iş mantığı Service'te).
  Saf hesap mantığı (örn. `PricingService`) yan etkisiz ve birim-testlenebilir olsun.
- **Next.js:** App Router; rol bazlı navigasyon; mobile-first, büyük dokunmatik
  butonlar, yüksek kontrast. Veri için TanStack Query, optimistic UI.
- **Prisma:** şema değişikliği = migration. Tablo/kolon adları `snake_case` (`@map`).
- **Doğrulama her girişte** (DTO). Para/oran hesapları sunucuda; istemciye güvenme.
- Mevcut koda uy: çevredeki isimlendirme, yorum yoğunluğu ve desenleri taklit et.

## 8. Komutlar

> macOS: `node`/`pnpm` `/opt/homebrew/bin`'de, Docker = **OrbStack** (`orb start`).
> Bash oturumları PATH'i korumaz → komut başına
> `export PATH="$HOME/.orbstack/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"`.

- `docker compose up -d` — postgres:16 + redis:7 (lokal altyapı)
- `pnpm install` — bağımlılıklar (pnpm 11; build izinleri `pnpm-workspace.yaml > allowBuilds`)
- `pnpm --filter @stok/shared build` — paylaşılan paketi derle (api'den önce gerekir)
- `pnpm --filter @stok/api exec prisma migrate dev` — şema → migration + otomatik generate
- `pnpm --filter @stok/api exec prisma db seed` — hesap planı + ilk admin (idempotent)
- `pnpm --filter @stok/api build` — NestJS derle (`dist/`)
- `pnpm --filter @stok/api test` — Jest (ledger entegrasyon testleri; DB + seed gerekli)
- API'yi çalıştır: `apps/api` içinde `set -a; . ./.env; set +a; node dist/main` → `http://localhost:3001/api`
- Health: `GET /api/health` (public). Login: `POST /api/auth/login {username,password}`.

## 9. Çalışan Varsayımlar (değiştirilebilir, plan §13)

1. Satışta stok **düşülür**; stok girişi ürün import/manuel düzenleme ile.
2. KDV ayrı `391 Hesaplanan KDV` hesabında izlenir.
3. `ledger_transactions` üst tablosu + `ledger_entries.customer_id` kullanılır.
4. Tahsilat→çeyrek eşlemesi **FIFO** (en eski çeyrekten kapanır).
5. Giriş **kullanıcı adı** ile (e-posta değil). Seed'deki ilk admin: kullanıcı adı `admin`, parola `admin` (üretimde mutlaka değiştir). User modelinde `email` alanı yoktur, `username` vardır.

> Bu varsayımlardan biri değişirse önce bu dosyayı ve docs/teknik-plan.md'yi güncelle.
