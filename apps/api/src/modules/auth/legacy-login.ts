import { createHash, timingSafeEqual } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { LEGACY_WEB_USER_TYPES } from '@mizuho/shared';
import { LegacyDbService, sql } from '../../legacy/legacy-db.service.js';

/** User aplikasi lama yang lolos cek password (tanpa kolom password). */
export interface LegacyUser {
  userId: string;
  name: string | null;
  email: string | null;
  userType: string;
}

/**
 * Hasil cek login ke `dbo.mc_mst_users` (baca saja, sesuai keputusan user 2026-12-16):
 * - `unavailable`: database lama tidak bisa dihubungi → AuthService memakai salinan password di Mizuho.
 * - `not-found`: bukan user aplikasi lama (mis. admin lokal Mizuho) → cek ke tabel Mizuho.
 * - `wrong`: password salah. `rejected`: password benar tapi user tidak boleh masuk (pesan untuk user).
 */
export type LegacyCheck =
  | { kind: 'unavailable' }
  | { kind: 'not-found' }
  | { kind: 'wrong' }
  | { kind: 'rejected'; message: string }
  | { kind: 'ok'; user: LegacyUser };

interface Row extends LegacyUser {
  status: string | null;
  failed: number | null;
  pwd: string | null;
  md5: string | null;
}

/** Batas tunggu cek ke database lama saat login; lewat dari ini dipakai salinan password di Mizuho. */
const LEGACY_LOGIN_TIMEOUT_MS = 5000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`tidak ada jawaban dalam ${ms / 1000} detik`)), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

const same = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

@Injectable()
export class LegacyLogin {
  private readonly logger = new Logger('LegacyLogin');

  constructor(private readonly db: LegacyDbService) {}

  async check(username: string, password: string): Promise<LegacyCheck> {
    let rows: Row[];
    let maxFailed = 3;
    try {
      // Pengecualian yang disetujui user: kolom password dibaca HANYA di sini untuk dibandingkan, tidak pernah
      // dikembalikan, dicatat, atau disimpan (lihat CLAUDE.md).
      [rows, maxFailed] = await withTimeout(Promise.all([
        this.db.query<Row>(sql`
          SELECT TOP 1 LTRIM(RTRIM(user_id)) AS userId, NULLIF(LTRIM(RTRIM(coll_name)), '') AS name,
            NULLIF(LTRIM(RTRIM(email_addr)), '') AS email, user_type AS userType, user_status AS status,
            failed_attempt AS failed, user_pwd AS pwd, encrypted_pwd AS md5
          FROM dbo.mc_mst_users WHERE user_id = ${username}`),
        this.db
          .query<{ v: string | null }>(sql`SELECT value1 AS v FROM dbo.mc_mst_mobile_setup WHERE keyname = 'MAX_FAILED_ATTEMPT'`)
          .then(([r]) => Number(r?.v) || 3),
      ]), LEGACY_LOGIN_TIMEOUT_MS);
    } catch (e) {
      const err = e as { name?: string; code?: string; message?: string };
      this.logger.warn(`Database aplikasi lama tidak bisa dihubungi saat login: ${[err.name, err.code, err.message?.split('\n')[0]].filter(Boolean).join(' / ') || String(e)}`);
      return { kind: 'unavailable' };
    }
    const r = rows[0];
    if (!r) return { kind: 'not-found' };

    // Teks biasa di user_pwd; kalau kosong, hash MD5 di encrypted_pwd (format diduga hex 32 karakter).
    const ok = r.pwd
      ? same(r.pwd, password)
      : !!r.md5 && same(r.md5.toLowerCase(), createHash('md5').update(password).digest('hex'));
    if (!ok) {
      this.logger.warn(`Login gagal (password salah) untuk user aplikasi lama ${r.userId}`);
      return { kind: 'wrong' };
    }
    if (!LEGACY_WEB_USER_TYPES.includes(r.userType)) {
      return { kind: 'rejected', message: 'Akun ini untuk aplikasi HP, tidak bisa login ke web.' };
    }
    if (r.status === 'N') return { kind: 'rejected', message: 'Akun Anda tidak aktif di aplikasi lama.' };
    if ((r.failed ?? 0) >= maxFailed) {
      return { kind: 'rejected', message: `Akun Anda diblokir di aplikasi lama (salah password ${maxFailed}x). Minta admin membuka blokir.` };
    }
    this.logger.log(`Login ${r.userId} dicek ke aplikasi lama: berhasil`);
    return { kind: 'ok', user: { userId: r.userId, name: r.name, email: r.email, userType: r.userType } };
  }

  /**
   * Apakah username ini user aplikasi lama. Kalau database lama tidak bisa dihubungi, ditebak dari role Mizuho-nya
   * (role = tipe user lama), supaya admin lokal tetap bisa ganti password.
   */
  async isLegacyUser(username: string, roleName: string): Promise<boolean> {
    try {
      const [r] = await withTimeout(
        this.db.query<{ n: number }>(sql`SELECT COUNT(*) AS n FROM dbo.mc_mst_users WHERE user_id = ${username}`),
        LEGACY_LOGIN_TIMEOUT_MS,
      );
      return Number(r?.n) > 0;
    } catch {
      return LEGACY_WEB_USER_TYPES.includes(roleName);
    }
  }
}
