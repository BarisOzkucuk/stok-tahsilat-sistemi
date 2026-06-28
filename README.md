# Stok & Tahsilat Yönetim Sistemi

FMCG (hızlı tüketim malları) toptan gıda dağıtımı yapan, tek şubeli işletmeler için
**operasyonel** sevkiyat ve tahsilat yönetim sistemi. Odak noktası: hız, müşteriye özel
sıfır‑hatalı fiyatlandırma, **3 aylık tahsilat döngüsü** ve **çek yaşam döngüsü** takibi.

> Bu bir resmi muhasebe/ERP yazılımı **değildir**. e‑Fatura, GİB entegrasyonu, KDV
> beyannamesi gibi işlemler kapsam dışıdır; bunlar mali müşavirde kalır. Sistem yalnızca
> operasyonel takip yapar ve müşavire temiz veri çıktısı sağlamak üzere tasarlanmıştır.

---

## ✨ Özellikler

- **Cari (müşteri) yönetimi** — CRUD, Excel/CSV ile toplu içe aktarım (UPSERT, mükerrer kontrolü), onaylı silme
- **Ürün katalogu** — fiyat ve stok takibi
- **Dinamik fiyatlandırma motoru** — müşteriye özel KDV/iskonto kuralları sepete otomatik uygulanır; uygulanan oranlar belgeye kalıcı yazılır
- **Satış / sevkiyat** — POS benzeri ekran, atomik işlem: sipariş + çift taraflı ledger + stok düşümü tek transaction'da; yetersiz stokta engelleme; risk limiti uyarısı
- **Tahsilat** — nakit ve müşteri çeki girişi
- **Çek yaşam döngüsü** — Portföyde → Tahsilde → Tahsil Edildi / Karşılıksız / İade (karşılıksızda borç geri yüklenir)
- **3 aylık tahsilat döngüsü** — çeyrek dönem borçları FIFO ile takip; vadesi yaklaşan tahsilat uyarıları
- **Dashboard** — toplam açık alacak, portföydeki çekler, vade uyarıları
- **Çift taraflı kayıt (Double‑Entry Ledger)** — append‑only, bakiye daima kayıtlardan hesaplanır, `NUMERIC(19,4)`
- **Güvenlik** — JWT (access) + HttpOnly refresh cookie, Argon2 parola, rol bazlı erişim (ADMIN / FINANCE / SALES)

---

## 🧱 Teknoloji Yığını

| Katman | Teknoloji |
|--------|-----------|
| Monorepo | pnpm workspaces + Turborepo |
| Backend | NestJS 11 (TypeScript) · Prisma ORM · PostgreSQL 16 · BullMQ + Redis 7 |
| Frontend | Next.js 15 (App Router) · React 19 · TailwindCSS v4 · TanStack Query |
| Kimlik | JWT · Argon2 · RBAC |
| Test | Jest |
| Altyapı | Docker / docker‑compose |

---

## 📁 Proje Yapısı

```
.
├── apps/
│   ├── api/                 # NestJS backend (port 3001, /api)
│   │   ├── prisma/          # schema.prisma, migrations, seed.ts, demo.ts
│   │   └── src/             # auth, customers, products, pricing, sales,
│   │                        #   finance (collections+checks), ledger, dashboard, import
│   └── web/                 # Next.js PWA frontend (port 3000)
│       └── src/app/         # login, dashboard, customers, products, sales, finance
├── packages/
│   └── shared/              # paylaşılan enum'lar + Zod şemaları + tipler
├── docs/
│   └── teknik-plan.md       # detaylı teknik tasarım
├── docker-compose.yml       # postgres + redis
├── CLAUDE.md                # mimari kurallar / geliştirme rehberi
└── turbo.json · pnpm-workspace.yaml
```

---

## ⚙️ Gereksinimler

- **Node.js** ≥ 20
- **pnpm** ≥ 9 (`npm i -g pnpm`)
- **Docker** (PostgreSQL + Redis için) — Docker Desktop, OrbStack vb.

---

## 🚀 Kurulum (Hızlı Başlangıç)

```bash
# 1) Bağımlılıkları kur
pnpm install

# 2) Ortam değişkenleri
cp .env.example .env                       # kök (docker-compose için)
```

Ardından iki dosyayı oluştur:

`apps/api/.env`:
```env
DATABASE_URL="postgresql://stok:stok_dev_pw@localhost:5432/stok_db?schema=public"
REDIS_HOST=localhost
REDIS_PORT=6379
JWT_ACCESS_SECRET=dev_access_secret_change_in_prod
JWT_REFRESH_SECRET=dev_refresh_secret_change_in_prod
JWT_ACCESS_TTL=900
JWT_REFRESH_TTL=604800
API_PORT=3001
WEB_ORIGIN=http://localhost:3000
SEED_ADMIN_USERNAME=admin
SEED_ADMIN_PASSWORD=admin
SEED_ADMIN_NAME=Sistem Yöneticisi
```

`apps/web/.env.local`:
```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api
```

```bash
# 3) PostgreSQL + Redis'i ayağa kaldır
docker compose up -d

# 4) Paylaşılan paketi derle (API'den önce gerekir)
pnpm --filter @stok/shared build

# 5) Veritabanı şeması + ilk admin (admin/admin)
pnpm --filter @stok/api exec prisma migrate deploy
pnpm --filter @stok/api exec prisma db seed

# 6) (Opsiyonel) Zengin demo veri (cari, ürün, satış, çek, dashboard)
pnpm --filter @stok/api exec tsx prisma/demo.ts
```

---

## ▶️ Çalıştırma (geliştirme)

İki ayrı terminalde:

```bash
# Backend (http://localhost:3001/api)
pnpm --filter @stok/api start:dev

# Frontend (http://localhost:3000)
pnpm --filter @stok/web dev
```

Tarayıcıda **http://localhost:3000** → giriş yap.

### 🔑 Varsayılan giriş

| Kullanıcı Adı | Parola |
|---------------|--------|
| `admin` | `admin` |

> ⚠️ **Güvenlik:** `admin/admin` yalnızca geliştirme içindir. Üretime çıkmadan önce
> `apps/api/.env` içindeki `SEED_ADMIN_*` değerlerini ve JWT secret'larını mutlaka değiştirin.

---

## 🔧 Kullanışlı Komutlar

```bash
docker compose up -d          # postgres + redis başlat
docker compose down           # durdur
pnpm --filter @stok/api test  # API testleri (ledger, fiyat motoru, çek döngüsü)
pnpm --filter @stok/api build # API derle
pnpm --filter @stok/web build # Web derle (üretim)
pnpm --filter @stok/api exec prisma studio          # DB görsel arayüzü
pnpm --filter @stok/api exec prisma migrate reset   # DB'yi sıfırla (DİKKAT: tüm veri silinir)
```

---

## 🧪 Test

```bash
pnpm --filter @stok/api test
```

Kapsam: çift taraflı ledger dengesi (Σborç = Σalacak), satış→çek akışının cari bakiyeyi
sıfırlaması, dinamik fiyat motoru (BDD Senaryo 1–2), çek yaşam döngüsü (karşılıksızda borç
geri yükleme) ve geçiş kuralları.

---

## 📐 İş Kuralları (özet)

- **Para** her zaman `Decimal(19,4)` — asla float.
- **Ledger append‑only** — kayıt silinmez/güncellenmez; düzeltme = ters kayıt.
- **Bakiye** hiçbir kolonda tutulmaz; `ledger_entries`'ten (Σborç − Σalacak) hesaplanır.
- **Finansal yazımlar** tek `prisma.$transaction` içinde (ACID) + cari/ürün satır kilidi (`FOR UPDATE`).
- **Yetkilendirme** her endpoint'te sunucu tarafında; yetkisiz erişim `403`.
- Detaylı tasarım: [`docs/teknik-plan.md`](docs/teknik-plan.md) · mimari kurallar: [`CLAUDE.md`](CLAUDE.md)

---

## 🚫 Kapsam Dışı

e‑Fatura / e‑Arşiv, GİB entegrasyonu, KDV beyannamesi, BA‑BS, yevmiye/büyük defter,
Sanal POS / online kredi kartı tahsilatı. Bu işlemler mali müşavirin sorumluluğundadır.
