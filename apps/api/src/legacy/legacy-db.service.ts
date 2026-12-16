import { Injectable, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { WRITE_SWITCH_FEATURES, type WriteSwitchFeature } from '@mizuho/shared';
import { PrismaMssql } from '@prisma/adapter-mssql';
import { Prisma, PrismaClient } from '../generated/prisma/client.js';
import type { ListQueryDto } from '../common/list-query.dto.js';
import { paginated } from '../common/list-query.dto.js';

const { sql, join, empty, raw } = Prisma;
export { sql, join, empty, raw };
export type Sql = Prisma.Sql;

/** GeneXus menyimpan tanggal kosong sebagai 1753-01-01; tanggal sebelum 1900 dianggap kosong. */
const real = (col: string) => `CASE WHEN ${col} >= '1900-01-01' THEN ${col} END`;
/** Kolom datetime → teks waktu lokal 'YYYY-MM-DD HH:MM:SS' (tidak bergeser zona waktu di web). */
export const dt = (col: string) => raw(`CONVERT(varchar(19), ${real(col)}, 120)`);
/** Kolom datetime → teks tanggal 'YYYY-MM-DD'. */
export const d = (col: string) => raw(`CONVERT(varchar(10), ${real(col)}, 23)`);
/** Kondisi: kolom tanggal benar-benar terisi (bukan NULL / tanggal kosong GeneXus). */
export const hasDate = (col: string) => raw(`${col} >= '1900-01-01'`);

/** `WHERE a AND b …` dari daftar kondisi (kosong → tanpa WHERE). */
export function where(conds: Sql[]): Sql {
  return conds.length ? sql`WHERE ${join(conds, ' AND ')}` : empty;
}

/** Kondisi kolom datetime berada pada rentang tanggal 'YYYY-MM-DD' (inklusif). */
export function dateRange(column: string, from?: string, to?: string): Sql[] {
  const c = raw(column);
  const out: Sql[] = [];
  if (from) out.push(sql`${c} >= CAST(${from} AS date)`);
  if (to) out.push(sql`${c} < DATEADD(day, 1, CAST(${to} AS date))`);
  return out;
}

/** Pola LIKE dengan wildcard di-escape ([%], [_], [[]). */
export function like(s: string): string {
  return `%${s.replace(/[[%_]/g, (m) => `[${m}]`)}%`;
}

export interface PageSort {
  /** Alias kolom yang boleh dipakai untuk sort (nama properti hasil query). */
  allowed: readonly string[];
  default: string;
  defaultOrder?: 'asc' | 'desc';
  /** Kolom tambahan supaya urutan stabil antar halaman (OFFSET/FETCH). */
  tiebreak?: readonly string[];
}

/** 'YYYY-MM-DD' → tanggal berikutnya (untuk batas atas rentang pada kolom teks). */
export function nextDay(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Koneksi ke database aplikasi lama, HANYA BACA.
 * Mizuho tidak pernah menjalankan migrasi atau menulis ke database ini; semua query lewat `query()` yang
 * menolak SQL selain SELECT / WITH. Database ini juga dibaca sistem inti, jadi jangan ubah strukturnya.
 * URL di `LEGACY_DATABASE_URL` (apps/api/.env); sebaiknya pakai login dengan role db_datareader saja.
 */
/**
 * Fitur yang boleh menulis ke database lama. Saklar `LEGACY_WRITE_ENABLED` di apps/api/.env berisi daftar fitur
 * yang aktif, dipisah koma (mis. `arh,users`); `true` = semua, kosong/`false` = tidak ada.
 * Pengecualian: approve-lkh / approve-cc / approve-skt (WRITE_SWITCH_FEATURES) TIDAK dibaca dari .env, tetapi dari
 * tabel AppWriteSwitch (tombol Buka/Kunci di Security → Saklar Approve; tanpa baris = terkunci). Statusnya disimpan di
 * memori oleh WriteSwitchService dan dibaca ulang dari database sebelum setiap tulis.
 */
export type LegacyWriteFeature = WriteSwitchFeature | 'arh' | 'mobile-setup' | 'users' | 'cancel-receipt' | 'reconcile' | 'lkh-comment';

const openSwitches = new Set<string>();
let switchLoader: (() => Promise<Set<string>>) | undefined;

const isSwitchFeature = (f: string): f is WriteSwitchFeature => (WRITE_SWITCH_FEATURES as readonly string[]).includes(f);

/** Dipanggil WriteSwitchService: cara membaca saklar dari database Mizuho. */
export function registerSwitchLoader(loader: () => Promise<Set<string>>) {
  switchLoader = loader;
}

/** Ganti isi cache saklar (setelah dibaca dari database). */
export function setOpenSwitches(open: Iterable<string>) {
  openSwitches.clear();
  for (const f of open) openSwitches.add(f);
}

export function legacyWriteEnabled(feature: LegacyWriteFeature): boolean {
  if (isSwitchFeature(feature)) return openSwitches.has(feature);
  const v = (process.env.LEGACY_WRITE_ENABLED ?? '').trim().toLowerCase();
  if (v === 'true') return true;
  return v.split(',').map((x) => x.trim()).includes(feature);
}

export function assertLegacyWrite(feature: LegacyWriteFeature) {
  if (!legacyWriteEnabled(feature)) {
    throw new ServiceUnavailableException(isSwitchFeature(feature)
      ? `Fitur "${feature}" masih terkunci (Security → Saklar Approve).`
      : `Perubahan data ke aplikasi lama untuk fitur ini belum diaktifkan (LEGACY_WRITE_ENABLED di apps/api/.env, fitur "${feature}").`);
  }
}

/** Seperti assertLegacyWrite, tetapi saklar approve dibaca ulang dari database dulu (dipakai tepat sebelum menulis). */
export async function assertLegacyWriteFresh(feature: LegacyWriteFeature) {
  if (isSwitchFeature(feature)) {
    if (!switchLoader) throw new ServiceUnavailableException('Saklar approve belum siap.');
    setOpenSwitches(await switchLoader());
  }
  assertLegacyWrite(feature);
}

@Injectable()
export class LegacyDbService implements OnModuleDestroy {
  private client?: PrismaClient;

  private get db(): PrismaClient {
    if (!this.client) {
      const url = process.env.LEGACY_DATABASE_URL;
      if (!url) throw new ServiceUnavailableException('Database aplikasi lama belum diatur (LEGACY_DATABASE_URL di apps/api/.env).');
      this.client = new PrismaClient({ adapter: new PrismaMssql(url) });
    }
    return this.client;
  }

  /**
   * Satu-satunya jalur tulis ke database lama: hanya UPDATE/INSERT (tidak pernah DELETE), dan hanya bila fiturnya aktif
   * (`LEGACY_WRITE_ENABLED`, atau tabel AppWriteSwitch untuk approve).
   * Saklar dicek sebelum koneksi dibuka. Beberapa UPDATE dijalankan dalam satu transaksi.
   * Mengembalikan jumlah baris yang berubah per UPDATE.
   */
  async update(feature: LegacyWriteFeature, ...qs: Sql[]): Promise<number[]> {
    await assertLegacyWriteFresh(feature);
    for (const q of qs) {
      if (!/^\s*(UPDATE|INSERT)\b/i.test(q.strings[0] ?? '')) throw new Error('LegacyDbService.update hanya menjalankan UPDATE atau INSERT.');
    }
    return this.db.$transaction(qs.map((q) => this.db.$executeRaw(q)));
  }

  async query<T>(q: Sql): Promise<T[]> {
    if (!/^\s*(SELECT|WITH)\b/i.test(q.strings[0] ?? '')) {
      throw new Error('LegacyDbService hanya menjalankan query SELECT.');
    }
    return this.db.$queryRaw<T[]>(q);
  }

  /** List berhalaman: `inner` adalah SELECT tanpa ORDER BY; sort hanya dari daftar alias yang diizinkan. */
  async page<T>(inner: Sql, q: ListQueryDto, s: PageSort) {
    const order = this.orderBy(q, s);
    const [count] = await this.query<{ n: number }>(sql`SELECT COUNT(*) AS n FROM (${inner}) x`);
    const data = await this.query<T>(
      sql`SELECT * FROM (${inner}) x ORDER BY ${order} OFFSET ${q.skip} ROWS FETCH NEXT ${q.pageSize} ROWS ONLY`,
    );
    return paginated(data, Number(count?.n ?? 0), q);
  }

  /** Semua baris (maks. `limit`) dengan urutan yang sama seperti `page()`; untuk unduhan Excel. */
  rows<T>(inner: Sql, q: Pick<ListQueryDto, 'sort' | 'order'>, s: PageSort, limit: number) {
    return this.query<T>(sql`SELECT TOP (${limit}) * FROM (${inner}) x ORDER BY ${this.orderBy(q, s)}`);
  }

  /** ORDER BY dari alias yang diizinkan saja (nama kolom tidak pernah diambil mentah dari request). */
  private orderBy(q: Pick<ListQueryDto, 'sort' | 'order'>, s: PageSort): Sql {
    const useReq = !!q.sort && s.allowed.includes(q.sort);
    const col = useReq ? q.sort! : s.default;
    const dir = (useReq ? q.order : s.defaultOrder ?? 'asc') === 'desc' ? 'DESC' : 'ASC';
    return raw([`x.[${col}] ${dir}`, ...(s.tiebreak ?? []).filter((t) => t !== col).map((t) => `x.[${t}] ASC`)].join(', '));
  }

  async onModuleDestroy() {
    await this.client?.$disconnect();
  }
}
