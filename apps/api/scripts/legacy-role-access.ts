// Hak akses menu awal untuk role hasil import user aplikasi lama (lihat import-legacy-users.ts).
//
//   npm run db:legacy-role-access            -> uji coba: tampilkan rencana, tidak menulis
//   npm run db:legacy-role-access -- --apply -> tulis (menimpa akses role-role ini saja)
//
// Aplikasi lama tidak menyimpan hak akses menu di database (tertanam di program GeneXus), jadi pemetaan ini disusun
// dari tugas tiap tipe user dan disetujui user 2026-12-15. Semua hanya LIHAT, kecuali hak UBAH di EDIT (ARH, Mobile
// Setup dan User Access Manager untuk SPU/ADM/ADMHO, disetujui user 2026-12-15); hak ubah lain dinyalakan saat tombolnya dibuat. Security (Users/Role/Hak Akses) tetap hanya Admin. Setelah ini, ubah lewat
// Security -> Hak Akses Role; menjalankan ulang script dengan --apply akan mengembalikan ke pemetaan di bawah.
import 'dotenv/config';
import { MATRIX_ITEMS } from '@mizuho/shared';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { createAdapter } from '../src/prisma/adapter.js';

const apply = process.argv.includes('--apply');
const group = (label: string) => MATRIX_ITEMS.filter((i) => i.group === label).map((i) => i.key);

const LEGACY_ALL = [
  ...group('Dashboard'), ...group('Supervisor'), ...group('Cashier'), ...group('Report'),
  ...group('Administrator'), 'mobile-setup',
];
const FIELD_HEAD = [...group('Dashboard'), ...group('Supervisor'), ...group('Report')];

const ACCESS: Record<string, string[]> = {
  ADM: LEGACY_ALL,
  ADMHO: LEGACY_ALL,
  SPU: LEGACY_ALL,
  SPV: FIELD_HEAD,
  ARH: FIELD_HEAD,
  BRO: [...FIELD_HEAD, ...group('Cashier')],
  CSH: ['cashier-reconcile', 'report-lkh', 'report-assignment'],
  AMH: [...group('Dashboard'), 'approve-skt', 'report-photo-skt'],
};

/** Menu yang juga boleh DIUBAH per role (harus ada juga di ACCESS role itu). */
const EDIT: Record<string, string[]> = {
  ADM: ['arh', 'mobile-setup', 'legacy-users'],
  ADMHO: ['arh', 'mobile-setup', 'legacy-users'],
  SPU: ['arh', 'mobile-setup', 'legacy-users'],
};

async function main() {
  const known = new Set(MATRIX_ITEMS.map((i) => i.key));
  for (const [role, keys] of Object.entries(ACCESS)) {
    const unknown = keys.filter((k) => !known.has(k));
    if (unknown.length) throw new Error(`Key menu tidak dikenal untuk ${role}: ${unknown.join(', ')}`);
    const stray = (EDIT[role] ?? []).filter((k) => !keys.includes(k));
    if (stray.length) throw new Error(`Hak ubah tanpa hak lihat untuk ${role}: ${stray.join(', ')}`);
  }
  const prisma = new PrismaClient({ adapter: createAdapter() });
  try {
    const roles = await prisma.role.findMany({ where: { name: { in: Object.keys(ACCESS) } } });
    const missing = Object.keys(ACCESS).filter((r) => !roles.some((x) => x.name === r));
    for (const role of roles) {
      const keys = [...new Set(ACCESS[role.name])];
      const edit = EDIT[role.name] ?? [];
      console.log(`${role.name.padEnd(6)} ${keys.length} menu: ${keys.join(', ')}${edit.length ? ` | ubah: ${edit.join(', ')}` : ''}`);
      if (!apply) continue;
      await prisma.$transaction([
        prisma.roleAccess.deleteMany({ where: { roleId: role.id } }),
        prisma.roleAccess.createMany({ data: keys.map((menuKey) => ({ roleId: role.id, menuKey, canEdit: edit.includes(menuKey) })) }),
      ]);
    }
    if (missing.length) console.log(`Role belum ada (jalankan db:import-legacy-users dulu): ${missing.join(', ')}`);
    console.log(apply ? 'Selesai: hak akses ditulis.' : 'UJI COBA (tidak ada yang ditulis). Tambah --apply untuk menulis.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
