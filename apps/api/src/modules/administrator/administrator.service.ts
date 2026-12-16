import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { AdministratorOptions, ArhCandidate, ArhDetail, ArhProfile, ArhProfileInput, ArhRow, ArhSaveResult, CancelRequestRow, LegacyRoleOption, LegacyUserRow } from '@mizuho/shared';
import { d, dt, hasDate, join, LegacyDbService, legacyWriteEnabled, like, nextDay, sql, where, type Sql } from '../../legacy/legacy-db.service.js';
import type { SupervisorQueryDto } from '../supervisor/supervisor.dto.js';

/** Kolom user lama yang boleh ditampilkan. Kolom password (user_pwd, encrypted_pwd) sengaja tidak pernah dipilih. */
const USER_SELECT = sql`
  SELECT u.user_id AS userId, NULLIF(u.coll_nik, '') AS nik, u.coll_name AS name, u.empl_branch AS branchId,
    b.branch_name AS branchName, u.user_type AS role,
    COALESCE(r.description, CASE u.user_type WHEN 'SPU' THEN 'Super User' END) AS roleName,
    u.jabatan, NULLIF(u.email_addr, '') AS email, NULLIF(u.spv_nik, '') AS spvNik, s.coll_name AS spvName,
    CASE WHEN u.user_status = 'N' THEN 0 ELSE 1 END AS active, u.failed_attempt AS failedAttempt,
    ${dt('u.last_change_pwd')} AS lastChangePwd
  FROM dbo.mc_mst_users u
  LEFT JOIN dbo.vmf_mst_branch b ON b.branch_id = u.empl_branch
  LEFT JOIN dbo.mc_mst_user_role r ON r.code = u.user_type
  OUTER APPLY (SELECT TOP 1 x.coll_name FROM dbo.mc_mst_users x WHERE u.spv_nik <> '' AND x.coll_nik = u.spv_nik) s`;

type RawUser = Omit<LegacyUserRow, 'active'> & { active: number | boolean };
const toUser = (r: RawUser): LegacyUserRow => ({ ...r, active: Boolean(r.active) });

const searchOf = (q: SupervisorQueryDto) => (q.search?.trim() ? like(q.search.trim()) : undefined);

/**
 * Halaman Administrator, dibaca dari database aplikasi lama (lihat Docs/struktur-database-lama.md).
 * Belum ada operasi tulis: ubah user, atur kolektor ARH, dan approve batal kwitansi masih di aplikasi lama.
 */
@Injectable()
export class AdministratorService {
  private readonly logger = new Logger('ArhEdit');

  constructor(private readonly db: LegacyDbService) {}

  async options(): Promise<AdministratorOptions> {
    const [roles, branches] = await Promise.all([
      this.db.query<LegacyRoleOption>(sql`
        SELECT code, description AS name FROM dbo.mc_mst_user_role
        UNION SELECT 'SPU', 'Super User'
        ORDER BY name`),
      this.db.query<AdministratorOptions['branches'][number]>(
        sql`SELECT branch_id AS id, branch_name AS name FROM dbo.vmf_mst_branch ORDER BY branch_id`,
      ),
    ]);
    return { roles, branches };
  }

  // ── User Access Manager ─────────────────────────────────────────────
  async users(q: SupervisorQueryDto) {
    const c: Sql[] = [];
    if (q.branch) c.push(sql`u.empl_branch = ${q.branch}`);
    if (q.status === 'ACTIVE') c.push(sql`ISNULL(u.user_status, '') <> 'N'`);
    if (q.status === 'INACTIVE') c.push(sql`u.user_status = 'N'`);
    if (q.role) c.push(sql`u.user_type = ${q.role}`);
    const s = searchOf(q);
    if (s) c.push(sql`(u.user_id LIKE ${s} OR u.coll_nik LIKE ${s} OR u.coll_name LIKE ${s} OR u.email_addr LIKE ${s})`);
    const res = await this.db.page<RawUser>(sql`${USER_SELECT} ${where(c)}`, q, {
      allowed: ['nik', 'name', 'branchName', 'roleName', 'email', 'spvName'],
      default: 'name', tiebreak: ['userId'],
    });
    return { ...res, data: res.data.map(toUser) };
  }

  // ── Area Recovery Head ──────────────────────────────────────────────
  private arhInner(c: Sql[]) {
    return sql`
      SELECT a.coll_nik AS nik, a.coll_name AS name, b.branch_name AS branchName, NULLIF(a.email_addr, '') AS email,
        (SELECT COUNT(*) FROM dbo.mc_mst_users k WHERE k.spv_nik = a.coll_nik) AS collectors
      FROM dbo.mc_mst_users a
      LEFT JOIN dbo.vmf_mst_branch b ON b.branch_id = a.empl_branch
      ${where([sql`a.user_type = 'ARH'`, sql`a.coll_nik <> ''`, ...c])}`;
  }

  arhList(q: SupervisorQueryDto) {
    const c: Sql[] = [];
    if (q.branch) c.push(sql`a.empl_branch = ${q.branch}`);
    const s = searchOf(q);
    if (s) c.push(sql`(a.coll_nik LIKE ${s} OR a.coll_name LIKE ${s})`);
    return this.db.page<ArhRow>(this.arhInner(c), q, {
      allowed: ['nik', 'name', 'branchName', 'collectors'], default: 'name', tiebreak: ['nik'],
    });
  }

  async arhDetail(nik: string): Promise<ArhDetail> {
    const [arh] = await this.db.query<ArhRow>(this.arhInner([sql`a.coll_nik = ${nik}`]));
    if (!arh) throw new NotFoundException(`Area Recovery Head ${nik} tidak ditemukan.`);
    const rows = await this.db.query<RawUser>(sql`${USER_SELECT} WHERE u.spv_nik = ${nik} ORDER BY u.coll_name, u.user_id`);
    return { arh, collectors: rows.map(toUser), writeEnabled: legacyWriteEnabled('arh') };
  }

  /** Data karyawan ARH untuk form Edit. Tidak memilih kolom password. */
  async arhProfile(nik: string): Promise<ArhProfile> {
    const [r] = await this.db.query<Omit<ArhProfile, 'active'> & { active: number | boolean }>(sql`
      SELECT TOP 1 coll_nik AS nik, user_id AS userId, ISNULL(coll_name, '') AS name, ISNULL(email_addr, '') AS email,
        ISNULL(empl_branch, '') AS branchId, ISNULL(mobile_phone, '') AS mobilePhone, ISNULL(jabatan, '') AS jabatan,
        CASE WHEN user_status = 'N' THEN 0 ELSE 1 END AS active
      FROM dbo.mc_mst_users WHERE coll_nik = ${nik} AND user_type = 'ARH'`);
    if (!r) throw new NotFoundException(`Area Recovery Head ${nik} tidak ditemukan.`);
    return { ...r, active: Boolean(r.active) };
  }

  /**
   * Edit data karyawan ARH di mc_mst_users: nama, email, cabang, no. HP, status (jabatan = deskripsi role ARH, seperti
   * User Access Manager lama) (aktif = status lama
   * dipertahankan/'' bila sebelumnya 'N'; nonaktif = 'N'). Nama baru ikut ditulis ke spv_name employee di bawahnya.
   * NIK, user_id, user_type dan password tidak diubah. Fitur `arh` di LEGACY_WRITE_ENABLED.
   */
  async saveArhProfile(nik: string, input: ArhProfileInput, username: string): Promise<ArhProfile> {
    const before = await this.arhProfile(nik);
    const [branch] = await this.db.query<{ n: number }>(sql`SELECT COUNT(*) AS n FROM dbo.vmf_mst_branch WHERE branch_id = ${input.branchId}`);
    if (!branch?.n) throw new BadRequestException(`Cabang ${input.branchId} tidak dikenal.`);
    const by = username.slice(0, 20);
    const qs: Sql[] = [sql`
      UPDATE dbo.mc_mst_users SET coll_name = ${input.name}, email_addr = ${input.email}, empl_branch = ${input.branchId},
        mobile_phone = ${input.mobilePhone},
        jabatan = UPPER(LEFT(ISNULL((SELECT TOP 1 description FROM dbo.mc_mst_user_role WHERE code = 'ARH'), jabatan), 80)),
        user_status = CASE WHEN ${input.active ? 1 : 0} = 1 THEN CASE WHEN user_status = 'N' THEN '' ELSE user_status END ELSE 'N' END,
        lastupdate_by = ${by}, lastupdate_timestamp = GETDATE()
      WHERE coll_nik = ${nik} AND user_type = 'ARH'`];
    if (input.name !== before.name) {
      qs.push(sql`UPDATE dbo.mc_mst_users SET spv_name = ${input.name}, lastupdate_by = ${by}, lastupdate_timestamp = GETDATE()
        WHERE spv_nik = ${nik}`);
    }
    await this.db.update('arh', ...qs);
    const changed = (Object.keys(input) as (keyof ArhProfileInput)[]).filter((k) => input[k] !== before[k]);
    this.logger.log(`Data ARH ${nik} diubah oleh ${username}: ${changed.join(', ') || 'tidak ada perubahan'}`);
    return this.arhProfile(nik);
  }

  /** Kolektor (CRC) yang sekarang di bawah ARH ini: daftar Edit Collectors (hanya untuk melepas). */
  arhCandidates(nik: string): Promise<ArhCandidate[]> {
    return this.db.query<ArhCandidate & { active: number | boolean }>(sql`
      SELECT u.coll_nik AS nik, u.coll_name AS name, b.branch_name AS branchName,
        CASE WHEN u.user_status = 'N' THEN 0 ELSE 1 END AS active,
        u.spv_nik AS arhNik, u.spv_name AS arhName
      FROM dbo.mc_mst_users u
      LEFT JOIN dbo.vmf_mst_branch b ON b.branch_id = u.empl_branch
      WHERE u.user_type = 'CRC' AND u.coll_nik <> '' AND u.spv_nik = ${nik}
      ORDER BY u.coll_name, u.coll_nik`).then((rows) => rows.map((r) => ({ ...r, active: Boolean(r.active) })));
  }

  /**
   * Edit Collectors: daftar NIK kolektor yang tetap di bawah ARH ini. Hanya boleh berisi kolektor (CRC) yang sekarang
   * sudah di bawah ARH ini (keputusan user 2026-12-15: tidak menambah/memindah dari ARH lain); yang tidak ada di daftar
   * dilepas (spv_nik/spv_name dikosongkan). lastupdate_by = username Mizuho (maks. 20). Fitur `arh` di LEGACY_WRITE_ENABLED.
   */
  async saveArhCollectors(nik: string, collectorNiks: string[], username: string): Promise<ArhSaveResult> {
    const [arh] = await this.db.query<{ nik: string }>(
      sql`SELECT TOP 1 coll_nik AS nik FROM dbo.mc_mst_users WHERE coll_nik = ${nik} AND user_type = 'ARH'`,
    );
    if (!arh) throw new NotFoundException(`Area Recovery Head ${nik} tidak ditemukan.`);
    const wanted = [...new Set(collectorNiks.map((x) => x.trim()).filter(Boolean))];
    const current = (await this.db.query<{ nik: string }>(
      sql`SELECT coll_nik AS nik FROM dbo.mc_mst_users WHERE user_type = 'CRC' AND spv_nik = ${nik}`,
    )).map((r) => r.nik);
    const outside = wanted.filter((x) => !current.includes(x));
    if (outside.length) throw new BadRequestException(`Bukan kolektor ARH ini: ${outside.join(', ')}`);
    const remove = current.filter((x) => !wanted.includes(x));
    if (!remove.length) return { added: 0, removed: 0 };

    const by = username.slice(0, 20);
    await this.db.update('arh', sql`
      UPDATE dbo.mc_mst_users SET spv_nik = NULL, spv_name = NULL, lastupdate_by = ${by}, lastupdate_timestamp = GETDATE()
      WHERE user_type = 'CRC' AND spv_nik = ${nik} AND coll_nik IN (${join(remove)})`);
    this.logger.log(`ARH ${nik} diubah oleh ${username}: ${remove.length} kolektor dilepas (${remove.join(', ')})`);
    return { added: 0, removed: remove.length };
  }

  // ── Cancel Approve ──────────────────────────────────────────────────
  async cancelRequests(q: SupervisorQueryDto) {
    const c: Sql[] = [];
    if (q.branch) c.push(sql`r.branchId = ${q.branch}`);
    if (q.collector) c.push(sql`r.collNik = ${q.collector}`);
    if (q.status) c.push(sql`r.status = ${q.status}`);
    if (q.dateFrom) c.push(sql`r.requestedAt >= ${q.dateFrom}`);
    if (q.dateTo) c.push(sql`r.requestedAt < ${nextDay(q.dateTo)}`);
    const s = searchOf(q);
    if (s) c.push(sql`(r.lkhNo LIKE ${s} OR r.contractNo LIKE ${s} OR r.custName LIKE ${s} OR r.receiptNo LIKE ${s})`);
    const res = await this.db.page<CancelRequestRow & { branchId?: string }>(sql`
      SELECT * FROM (
        SELECT k.ldv_no AS lkhNo, ${d('h.lkh_date')} AS lkhDate, h.branch_id AS branchId,
          COALESCE(NULLIF(h.branch_name, ''), hb.branch_name) AS branchName,
          h.coll_nik AS collNik, h.coll_name AS collName, k.contract_no AS contractNo, ld.cust_name AS custName,
          NULLIF(k.struk_no, '') AS receiptNo, ISNULL(k.received_amt, 0) AS amount,
          CASE WHEN k.cancel_request = '2' THEN 'APPROVED' WHEN k.cancel_request = '1' THEN 'REQUESTED' WHEN ${hasDate('k.date_reject')} THEN 'REJECTED' ELSE 'REQUESTED' END AS status,
          NULLIF(k.SPV_NIK, '') AS spvNik, sp.coll_name AS spvName, NULLIF(k.ADM_NIK, '') AS adminNik,
          ${dt('k.date_request')} AS requestedAt, COALESCE(${dt('k.date_approve')}, ${dt('k.date_reject')}) AS decidedAt,
          NULLIF(k.cancelled_comments, '') AS comments
        FROM dbo.vmf_trn_rvcoll_comment k
        LEFT JOIN inoutbnd.vmf_out_lkh_header h ON h.lkh_no = k.ldv_no
        LEFT JOIN dbo.vmf_mst_branch hb ON hb.branch_id = h.branch_id
        LEFT JOIN inoutbnd.vmf_out_lkh_detail ld ON ld.lkh_no = k.ldv_no AND ld.contract_no = k.contract_no
        OUTER APPLY (SELECT TOP 1 x.coll_name FROM dbo.mc_mst_users x WHERE k.spv_nik <> '' AND x.coll_nik = k.spv_nik) sp
        WHERE ISNULL(k.cancel_request, '') <> '' OR ${hasDate('k.date_request')}
      ) r ${where(c)}`, q, {
      allowed: ['lkhNo', 'lkhDate', 'collName', 'contractNo', 'custName', 'receiptNo', 'amount', 'status', 'requestedAt', 'decidedAt'],
      default: 'requestedAt', defaultOrder: 'desc', tiebreak: ['lkhNo', 'contractNo'],
    });
    return { ...res, data: res.data.map(({ branchId: _b, ...r }) => r) };
  }
}
