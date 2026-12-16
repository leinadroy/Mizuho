import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { EmployeeOption, LegacyUserCreate, LegacyUserInput, LegacyUserProfile, SupervisorOption } from '@mizuho/shared';
import { empty, LegacyDbService, legacyWriteEnabled, like, sql, type Sql } from '../../legacy/legacy-db.service.js';

/**
 * Tambah / ubah / nonaktifkan user aplikasi lama (dbo.mc_mst_users), aturan disetujui user 2026-12-15:
 * - Tambah: karyawan dari dbo.vmf_mst_employee yang belum punya user; user_id = coll_nik = NIK; nama & cabang dari
 *   master karyawan; password awal = value1 parameter DEFAULT_PASSWORD, disalin di dalam SQL (Mizuho tidak membacanya).
 * - Ubah: nama, email, cabang, no. HP, role, atasan, status ('N' = nonaktif). Nama baru ikut ke spv_name bawahan.
 * - Jabatan selalu = deskripsi role (mc_mst_user_role) huruf besar, seperti aplikasi lama (isian jabatan diabaikan);
 *   role tanpa deskripsi (SPU) → user baru '', user lama tetap.
 * - Reset salah login: failed_attempt = NULL (seperti Unblock lama).
 * Kolom password tidak pernah dipilih. Semua tulis lewat LegacyDbService.update('users', …).
 */
@Injectable()
export class LegacyUsersService {
  private readonly logger = new Logger('LegacyUsers');

  constructor(private readonly db: LegacyDbService) {}

  writeStatus() {
    return { enabled: legacyWriteEnabled('users') };
  }

  /** Karyawan yang belum punya user, untuk dipilih di Tambah User (maks. 30 per pencarian). */
  employees(search?: string): Promise<EmployeeOption[]> {
    const s = search?.trim();
    return this.db.query<EmployeeOption>(sql`
      SELECT TOP 30 e.empl_nik AS nik, e.empl_name AS name, e.empl_branch AS branchId, b.branch_name AS branchName, e.empl_job AS job
      FROM dbo.vmf_mst_employee e
      LEFT JOIN dbo.vmf_mst_branch b ON b.branch_id = e.empl_branch
      WHERE NOT EXISTS (SELECT 1 FROM dbo.mc_mst_users u WHERE u.coll_nik = e.empl_nik OR u.user_id = e.empl_nik)
        ${s ? sql`AND (e.empl_nik LIKE ${like(s)} OR e.empl_name LIKE ${like(s)})` : empty}
      ORDER BY e.empl_name, e.empl_nik`);
  }

  /** Calon atasan: user SPV dan ARH. */
  supervisors(): Promise<SupervisorOption[]> {
    return this.db.query<SupervisorOption>(sql`
      SELECT u.coll_nik AS nik, u.coll_name AS name, u.user_type AS role, b.branch_name AS branchName
      FROM dbo.mc_mst_users u LEFT JOIN dbo.vmf_mst_branch b ON b.branch_id = u.empl_branch
      WHERE u.user_type IN ('SPV', 'ARH') AND ISNULL(u.coll_nik, '') <> ''
      ORDER BY u.coll_name`);
  }

  async profile(userId: string): Promise<LegacyUserProfile> {
    const [r] = await this.db.query<Omit<LegacyUserProfile, 'active'> & { active: number | boolean }>(sql`
      SELECT TOP 1 user_id AS userId, ISNULL(coll_nik, '') AS nik, ISNULL(coll_name, '') AS name, ISNULL(email_addr, '') AS email,
        ISNULL(empl_branch, '') AS branchId, ISNULL(mobile_phone, '') AS mobilePhone, ISNULL(jabatan, '') AS jabatan,
        ISNULL(user_type, '') AS role, ISNULL(spv_nik, '') AS spvNik, NULLIF(spv_name, '') AS spvName, ISNULL(failed_attempt, 0) AS failedAttempt,
        CASE WHEN user_status = 'N' THEN 0 ELSE 1 END AS active
      FROM dbo.mc_mst_users WHERE user_id = ${userId}`);
    if (!r) throw new NotFoundException(`User ${userId} tidak ditemukan.`);
    return { ...r, active: Boolean(r.active) };
  }

  private async checkRole(role: string) {
    if (role === 'SPU') return;
    const [r] = await this.db.query<{ n: number }>(sql`SELECT COUNT(*) AS n FROM dbo.mc_mst_user_role WHERE code = ${role}`);
    if (!r?.n) throw new BadRequestException(`Role ${role} tidak dikenal.`);
  }

  private async checkBranch(branchId: string) {
    const [r] = await this.db.query<{ n: number }>(sql`SELECT COUNT(*) AS n FROM dbo.vmf_mst_branch WHERE branch_id = ${branchId}`);
    if (!r?.n) throw new BadRequestException(`Cabang ${branchId} tidak dikenal.`);
  }

  /** Nama atasan untuk spv_name; '' bila tanpa atasan. */
  private async supervisorName(spvNik: string, selfNik: string, currentSpv = ''): Promise<string> {
    if (!spvNik) return '';
    if (spvNik === selfNik) throw new BadRequestException('User tidak bisa menjadi atasannya sendiri.');
    // Atasan yang sudah tercatat boleh dipertahankan walau tipenya bukan SPV/ARH (data lama: beberapa CRC di bawah CRC).
    const keep = spvNik === currentSpv;
    const [r] = await this.db.query<{ name: string | null }>(sql`
      SELECT TOP 1 coll_name AS name FROM dbo.mc_mst_users
      WHERE coll_nik = ${spvNik} ${keep ? empty : sql`AND user_type IN ('SPV', 'ARH')`}`);
    if (!r) throw new BadRequestException(`Atasan ${spvNik} bukan Supervisor/ARH yang dikenal.`);
    return (r.name ?? '').slice(0, 120);
  }

  async create(input: LegacyUserCreate, username: string): Promise<LegacyUserProfile> {
    await this.checkRole(input.role);
    const [emp] = await this.db.query<{ nik: string; taken: number }>(sql`
      SELECT TOP 1 e.empl_nik AS nik,
        (SELECT COUNT(*) FROM dbo.mc_mst_users u WHERE u.coll_nik = e.empl_nik OR u.user_id = e.empl_nik) AS taken
      FROM dbo.vmf_mst_employee e WHERE e.empl_nik = ${input.nik}`);
    if (!emp) throw new BadRequestException(`NIK ${input.nik} tidak ada di master karyawan.`);
    if (emp.taken) throw new ConflictException(`NIK ${input.nik} sudah punya user.`);
    const [pwd] = await this.db.query<{ n: number }>(sql`
      SELECT COUNT(*) AS n FROM dbo.mc_mst_mobile_setup WHERE keyname = 'DEFAULT_PASSWORD' AND ISNULL(value1, '') <> ''`);
    if (!pwd?.n) throw new BadRequestException('Parameter DEFAULT_PASSWORD di Mobile Setup kosong; isi dulu di aplikasi lama.');
    const spvName = await this.supervisorName(input.spvNik, input.nik);
    const by = username.slice(0, 20);
    const [n] = await this.db.update('users', sql`
      INSERT INTO dbo.mc_mst_users (user_id, coll_nik, coll_name, empl_branch, user_type, email_addr, mobile_phone, jabatan,
        spv_nik, spv_name, user_status, failed_attempt, forgot_pwd, user_pwd,
        created_by, created_timestamp, lastupdate_by, lastupdate_timestamp)
      SELECT e.empl_nik, e.empl_nik, LEFT(e.empl_name, 120), e.empl_branch, ${input.role}, ${input.email}, ${input.mobilePhone},
        UPPER(LEFT(ISNULL((SELECT TOP 1 description FROM dbo.mc_mst_user_role WHERE code = ${input.role}), ''), 80)), ${input.spvNik}, ${spvName}, '', 0, 0,
        (SELECT TOP 1 LEFT(s.value1, 20) FROM dbo.mc_mst_mobile_setup s WHERE s.keyname = 'DEFAULT_PASSWORD'),
        ${by}, GETDATE(), ${by}, GETDATE()
      FROM dbo.vmf_mst_employee e
      WHERE e.empl_nik = ${input.nik}
        AND NOT EXISTS (SELECT 1 FROM dbo.mc_mst_users u WHERE u.coll_nik = e.empl_nik OR u.user_id = e.empl_nik)`);
    if (!n) throw new ConflictException(`NIK ${input.nik} sudah punya user.`);
    this.logger.log(`User ${input.nik} (${input.role}) dibuat oleh ${username}`);
    return this.profile(input.nik);
  }

  async update(userId: string, input: LegacyUserInput, username: string): Promise<LegacyUserProfile> {
    const before = await this.profile(userId);
    await this.checkRole(input.role);
    await this.checkBranch(input.branchId);
    const spvName = await this.supervisorName(input.spvNik, before.nik, before.spvNik);
    const by = username.slice(0, 20);
    const qs: Sql[] = [sql`
      UPDATE dbo.mc_mst_users SET coll_name = ${input.name}, email_addr = ${input.email}, empl_branch = ${input.branchId},
        mobile_phone = ${input.mobilePhone}, jabatan = UPPER(LEFT(ISNULL((SELECT TOP 1 description FROM dbo.mc_mst_user_role WHERE code = ${input.role}), jabatan), 80)), user_type = ${input.role},
        spv_nik = ${input.spvNik}, spv_name = ${spvName},
        user_status = CASE WHEN ${input.active ? 1 : 0} = 1 THEN CASE WHEN user_status = 'N' THEN '' ELSE user_status END ELSE 'N' END,
        lastupdate_by = ${by}, lastupdate_timestamp = GETDATE()
      WHERE user_id = ${userId}`];
    if (before.nik && input.name !== before.name) {
      qs.push(sql`UPDATE dbo.mc_mst_users SET spv_name = ${input.name}, lastupdate_by = ${by}, lastupdate_timestamp = GETDATE()
        WHERE spv_nik = ${before.nik}`);
    }
    await this.db.update('users', ...qs);
    const changed = (Object.keys(input) as (keyof LegacyUserInput)[]).filter((k) => input[k] !== before[k]);
    this.logger.log(`User ${userId} diubah oleh ${username}: ${changed.join(', ') || 'tidak ada perubahan'}`);
    return this.profile(userId);
  }

  async resetFailed(userId: string, username: string): Promise<LegacyUserProfile> {
    await this.profile(userId);
    await this.db.update('users', sql`
      UPDATE dbo.mc_mst_users SET failed_attempt = NULL, lastupdate_by = ${username.slice(0, 20)}, lastupdate_timestamp = GETDATE()
      WHERE user_id = ${userId}`);
    this.logger.log(`Salah login user ${userId} di-reset oleh ${username}`);
    return this.profile(userId);
  }
}
