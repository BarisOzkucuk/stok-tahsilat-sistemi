import { PrismaClient } from '@prisma/client';
import { hash } from '@node-rs/argon2';
import { CHART_OF_ACCOUNTS } from '@stok/shared';

const prisma = new PrismaClient();

async function main() {
  // 1) Hesap planı (idempotent upsert)
  for (const acc of CHART_OF_ACCOUNTS) {
    await prisma.ledgerAccount.upsert({
      where: { code: acc.code },
      update: { name: acc.name, type: acc.type as never },
      create: { code: acc.code, name: acc.name, type: acc.type as never },
    });
  }
  console.log(`✓ Hesap planı: ${CHART_OF_ACCOUNTS.length} hesap hazır`);

  // 2) İlk admin
  const username = process.env.SEED_ADMIN_USERNAME ?? 'admin';
  const password = process.env.SEED_ADMIN_PASSWORD ?? 'admin';
  const name = process.env.SEED_ADMIN_NAME ?? 'Sistem Yöneticisi';
  const passwordHash = await hash(password);

  await prisma.user.upsert({
    where: { username },
    update: {},
    create: { username, name, passwordHash, role: 'ADMIN' },
  });
  console.log(`✓ Admin hazır: kullanıcı adı '${username}'`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error('Seed hatası:', e);
    await prisma.$disconnect();
    process.exit(1);
  });
