// Isi awal security: role Admin (akses penuh) dan User, plus user admin pertama.
// Jalankan: npm run db:seed  (aman diulang; data yang sudah ada tidak diubah).
// Username/password admin dibaca dari SEED_ADMIN_USERNAME / SEED_ADMIN_PASSWORD di apps/api/.env.
import 'dotenv/config';
import { SUPER_ROLE } from '@mizuho/shared';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { createAdapter } from '../src/prisma/adapter.js';
import { hashPassword } from '../src/modules/auth/password.js';

const prisma = new PrismaClient({ adapter: createAdapter() });

async function main() {
  const admin = await prisma.role.upsert({ where: { name: SUPER_ROLE }, update: {}, create: { name: SUPER_ROLE } });
  const userRole = await prisma.role.findUnique({ where: { name: 'User' } });
  if (!userRole) {
    await prisma.role.create({ data: { name: 'User', access: { create: [{ menuKey: 'test', canEdit: false }] } } });
    console.log('Role "User" dibuat (hak: lihat Test Database).');
  }

  const username = process.env.SEED_ADMIN_USERNAME?.trim() || 'admin';
  if (await prisma.user.count({ where: { username } })) {
    console.log(`User "${username}" sudah ada, tidak diubah.`);
    return;
  }
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password || password.length < 8) throw new Error('Isi SEED_ADMIN_PASSWORD (minimal 8 karakter) di apps/api/.env dulu.');
  await prisma.user.create({
    data: { username, fullName: 'Administrator', roleId: admin.id, passwordHash: await hashPassword(password) },
  });
  console.log(`User "${username}" (role ${SUPER_ROLE}) dibuat. Password ada di SEED_ADMIN_PASSWORD; ganti setelah login.`);
}

main()
  .catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
