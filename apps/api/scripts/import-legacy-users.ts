// Salin user web dari aplikasi lama (dbo.mc_mst_users) ke AppUser Mizuho.
//
//   npm run db:import-legacy-users            -> uji coba: hanya hitung, tidak menulis apa pun
//   npm run db:import-legacy-users -- --apply -> tulis ke database Mizuho
//
// Aturan (disetujui user 2026-12-15):
// - Hanya tipe user web (WEB_TYPES); kolektor/eksekutor (CRC, EXE, COLLECTOR) memakai aplikasi HP.
// - Satu role Mizuho per tipe lama (ADM, SPV, ...), dibuat tanpa akses menu; akses diatur di menu Security.
// - Password lama tersimpan sebagai teks biasa di `user_pwd`: dibaca dan LANGSUNG di-hash bcrypt di memori.
//   Nilainya tidak pernah dicetak, dicatat, atau disimpan di file.
// - User tanpa password teks (hanya MD5 di `encrypted_pwd`, atau kosong) dan user berstatus 'N' dibuat NONAKTIF
//   dengan password acak; admin harus reset password-nya.
// - User yang username-nya sudah ada di Mizuho dilewati (password yang sudah diganti di Mizuho tidak tertimpa).
// - Database lama hanya dibaca (SELECT).
import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { PrismaMssql } from '@prisma/adapter-mssql';
import { LEGACY_WEB_USER_TYPES } from '@mizuho/shared';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { createAdapter } from '../src/prisma/adapter.js';
import { hashPassword } from '../src/modules/auth/password.js';

const WEB_TYPES = LEGACY_WEB_USER_TYPES;
const apply = process.argv.includes('--apply');

interface LegacyUser {
  userId: string;
  name: string | null;
  email: string | null;
  userType: string;
  status: string | null;
  pwd: string | null;
}

async function main() {
  const legacyUrl = process.env.LEGACY_DATABASE_URL;
  if (!legacyUrl) throw new Error('LEGACY_DATABASE_URL belum diisi di apps/api/.env.');
  const legacy = new PrismaClient({ adapter: new PrismaMssql(legacyUrl) });
  const prisma = new PrismaClient({ adapter: createAdapter() });
  try {
    // Satu-satunya tempat yang sengaja membaca user_pwd (lihat CLAUDE.md); hasilnya hanya masuk ke bcrypt.
    const rows = await legacy.$queryRawUnsafe<LegacyUser[]>(`
      SELECT LTRIM(RTRIM(user_id)) AS userId, NULLIF(LTRIM(RTRIM(coll_name)), '') AS name,
        NULLIF(LTRIM(RTRIM(email_addr)), '') AS email, user_type AS userType, user_status AS status, user_pwd AS pwd
      FROM dbo.mc_mst_users
      WHERE user_type IN (${WEB_TYPES.map((t) => `'${t}'`).join(',')}) AND ISNULL(user_id, '') <> ''`);

    const existing = new Set((await prisma.user.findMany({ select: { username: true } })).map((u) => u.username.toLowerCase()));
    const roles = new Map((await prisma.role.findMany()).map((r) => [r.name, r.id]));
    const stats = { found: rows.length, skippedExisting: 0, active: 0, inactive: 0, rolesCreated: 0 };
    const byType = new Map<string, number>();

    for (const r of rows) {
      if (existing.has(r.userId.toLowerCase())) { stats.skippedExisting++; continue; }
      existing.add(r.userId.toLowerCase());
      const hasPwd = !!r.pwd && r.pwd.length > 0;
      const isActive = hasPwd && r.status !== 'N';
      if (isActive) stats.active++; else stats.inactive++;
      byType.set(r.userType, (byType.get(r.userType) ?? 0) + 1);
      if (!apply) continue;

      let roleId = roles.get(r.userType);
      if (roleId === undefined) {
        roleId = (await prisma.role.create({ data: { name: r.userType } })).id;
        roles.set(r.userType, roleId);
        stats.rolesCreated++;
      }
      await prisma.user.create({
        data: {
          username: r.userId.slice(0, 50),
          fullName: (r.name ?? r.userId).slice(0, 100),
          email: r.email?.slice(0, 100) ?? null,
          roleId,
          isActive,
          passwordHash: await hashPassword(hasPwd ? r.pwd! : randomBytes(24).toString('base64')),
        },
      });
    }

    console.log(apply ? 'Selesai, data ditulis ke database Mizuho.' : 'UJI COBA (tidak ada yang ditulis). Tambah --apply untuk menulis.');
    console.log(`User web di aplikasi lama : ${stats.found}`);
    console.log(`Dilewati (sudah ada)      : ${stats.skippedExisting}`);
    console.log(`Dibuat aktif              : ${stats.active}`);
    console.log(`Dibuat nonaktif (perlu reset password): ${stats.inactive}`);
    console.log(`Per tipe                  : ${[...byType].map(([t, n]) => `${t} ${n}`).join(', ')}`);
    if (apply) console.log(`Role baru dibuat          : ${stats.rolesCreated} (tanpa akses menu; atur di menu Security)`);
  } finally {
    await Promise.all([legacy.$disconnect(), prisma.$disconnect()]);
  }
}

main().catch((e) => {
  // Pesan error saja, tanpa data baris (bisa berisi password).
  console.error(e instanceof Error ? e.message.split('\n')[0] : 'Gagal.');
  process.exitCode = 1;
});
