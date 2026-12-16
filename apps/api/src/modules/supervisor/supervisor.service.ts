import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type {
  CcRow, DocumentRow, LkhContractRow, LkhDetail, LkhRow, MonitoringRow, PositionRow, ReceiptRow, SktRow, SupervisorOptions,
} from '@mizuho/shared';
import { paginated } from '../../common/list-query.dto.js';
import { assertLegacyWrite, d, dateRange, dt, empty, hasDate, join, LegacyDbService, like, nextDay, sql, where, type Sql } from '../../legacy/legacy-db.service.js';
import type { PositionQueryDto, SupervisorQueryDto } from './supervisor.dto.js';

const DT = dt;
const D = d;

/** Filter rentang tanggal pada kolom teks 'YYYY-MM-DD…' (hasil DT/D) di query pembungkus. */
function textRange(col: Sql, from?: string, to?: string): Sql[] {
  const out: Sql[] = [];
  if (from) out.push(sql`${col} >= ${from}`);
  if (to) out.push(sql`${col} < ${nextDay(to)}`);
  return out;
}

const searchOf = (q: SupervisorQueryDto) => (q.search?.trim() ? like(q.search.trim()) : undefined);

/**
 * Halaman Supervisor, dibaca dari database aplikasi lama (lihat Docs/struktur-database-lama.md).
 * Satu-satunya operasi tulis: approve LKH (terkunci saklar LEGACY_WRITE_ENABLED); validasi lain masih di aplikasi lama.
 */
@Injectable()
export class SupervisorService {
  private readonly logger = new Logger('ApproveLkh');

  constructor(private readonly db: LegacyDbService) {}

  async options(): Promise<SupervisorOptions> {
    const [branches, collectors] = await Promise.all([
      this.db.query<SupervisorOptions['branches'][number]>(
        sql`SELECT branch_id AS id, branch_name AS name FROM dbo.vmf_mst_branch ORDER BY branch_id`,
      ),
      this.db.query<SupervisorOptions['collectors'][number]>(sql`
        SELECT coll_nik AS nik, MAX(coll_name) AS name, MAX(empl_branch) AS branchId, MAX(user_type) AS role
        FROM dbo.mc_mst_users
        WHERE coll_nik IS NOT NULL AND coll_nik <> '' AND user_type IN ('CRC', 'EXE')
        GROUP BY coll_nik ORDER BY MAX(coll_name)`),
    ]);
    return { branches, collectors };
  }

  // ── Collector Monitoring ────────────────────────────────────────────
  async monitoring(q: SupervisorQueryDto) {
    const c: Sql[] = [];
    if (q.branch) c.push(sql`h.branch_id = ${q.branch}`);
    if (q.collector) c.push(sql`h.coll_nik = ${q.collector}`);
    c.push(...dateRange('h.lkh_date', q.dateFrom, q.dateTo));
    const s = searchOf(q);
    if (s) c.push(sql`(d.contract_no LIKE ${s} OR d.cust_name LIKE ${s} OR h.lkh_no LIKE ${s})`);
    const inner = sql`
      SELECT h.lkh_no AS lkhNo, ${D('h.lkh_date')} AS lkhDate, COALESCE(NULLIF(h.branch_name, ''), hb.branch_name) AS branchName,
        h.coll_nik AS collNik, h.coll_name AS collName, d.contract_no AS contractNo, d.cust_name AS custName,
        ISNULL(d.prnc_ambc, 0) + ISNULL(d.intr_ambc, 0) AS ambc, ISNULL(d.prnc_ac, 0) + ISNULL(d.intr_ac, 0) AS ac,
        d.ovd, ${D('d.due_date')} AS dueDate, i.lkp_flag AS parameter
      FROM inoutbnd.vmf_out_lkh_header h
      JOIN inoutbnd.vmf_out_lkh_detail d ON d.lkh_no = h.lkh_no
      LEFT JOIN inoutbnd.vmf_in_lkh_detail i ON i.lkp_no = d.lkh_no AND i.contract_no = d.contract_no
      LEFT JOIN dbo.vmf_mst_branch hb ON hb.branch_id = h.branch_id
      ${where(c)}`;
    const res = await this.db.page<MonitoringRow>(inner, q, {
      allowed: ['lkhDate', 'lkhNo', 'collName', 'contractNo', 'custName', 'ambc', 'ac', 'ovd', 'dueDate', 'parameter'],
      default: 'lkhDate', defaultOrder: 'desc', tiebreak: ['lkhNo', 'contractNo'],
    });
    await this.attachVisits(res.data);
    return res;
  }

  /** Jam datang (foto "Photo On Arrival") dan jam selesai (hasil kunjungan disimpan), hanya untuk baris halaman ini. */
  private async attachVisits(rows: MonitoringRow[]) {
    const lkhs = [...new Set(rows.map((r) => r.lkhNo))];
    if (!lkhs.length) return;
    const [visits, photos] = await Promise.all([
      this.db.query<{ lkhNo: string; contractNo: string; timeOut: string | null; paid: number | null }>(sql`
        SELECT ldv_no AS lkhNo, contract_no AS contractNo, ${DT('MAX(created_timestamp)')} AS timeOut,
          SUM(CASE WHEN cancel_request = '2' THEN 0 ELSE ISNULL(received_amt, 0) END) AS paid
        FROM dbo.vmf_trn_rvcoll_comment WHERE ldv_no IN (${join(lkhs)}) GROUP BY ldv_no, contract_no`),
      this.db.query<{ lkhNo: string; contractNo: string; timeIn: string | null }>(sql`
        SELECT ldv_no AS lkhNo, contract_no AS contractNo, ${DT('MIN(created_timestamp)')} AS timeIn
        FROM dbo.mc_trn_photo WHERE label = 'Photo On Arrival' AND ldv_no IN (${join(lkhs)}) GROUP BY ldv_no, contract_no`),
    ]);
    const key = (a: { lkhNo: string; contractNo: string }) => `${a.lkhNo}|${a.contractNo}`;
    const v = new Map(visits.map((x) => [key(x), x]));
    const p = new Map(photos.map((x) => [key(x), x]));
    for (const r of rows) {
      r.timeIn = p.get(key(r))?.timeIn ?? null;
      r.timeOut = v.get(key(r))?.timeOut ?? null;
      r.paid = v.get(key(r))?.paid ?? null;
    }
  }

  // ── Approve LKH ─────────────────────────────────────────────────────
  private lkhInner(c: Sql[]) {
    return sql`
      SELECT o.lkh_no AS lkhNo, ${D('o.lkh_date')} AS lkhDate, COALESCE(NULLIF(o.branch_name, ''), ob.branch_name) AS branchName,
        o.coll_nik AS collNik, o.coll_name AS collName,
        CASE WHEN i.App_Status = 'APP' THEN 'APPROVED' WHEN i.close_batch = 'Y' THEN 'NEED_APPROVAL' ELSE 'OPEN' END AS status,
        i.Data_Status AS dataStatus, ${DT('i.close_batch_date')} AS closeBatchDate
      FROM inoutbnd.vmf_out_lkh_header o
      LEFT JOIN inoutbnd.vmf_in_lkh_header i ON i.lkh_no = o.lkh_no
      LEFT JOIN dbo.vmf_mst_branch ob ON ob.branch_id = o.branch_id
      ${where(c)}`;
  }

  async lkhList(q: SupervisorQueryDto) {
    const c: Sql[] = [];
    if (q.branch) c.push(sql`o.branch_id = ${q.branch}`);
    if (q.collector) c.push(sql`o.coll_nik = ${q.collector}`);
    c.push(...dateRange('o.lkh_date', q.dateFrom, q.dateTo));
    const notApp = sql`(i.App_Status IS NULL OR i.App_Status <> 'APP')`;
    if (q.status === 'APPROVED') c.push(sql`i.App_Status = 'APP'`);
    if (q.status === 'NEED_APPROVAL') c.push(sql`${notApp} AND i.close_batch = 'Y'`);
    if (q.status === 'OPEN') c.push(sql`${notApp} AND (i.close_batch IS NULL OR i.close_batch <> 'Y')`);
    const s = searchOf(q);
    if (s) c.push(sql`(o.lkh_no LIKE ${s} OR o.coll_name LIKE ${s} OR o.coll_nik LIKE ${s})`);
    const res = await this.db.page<LkhRow>(this.lkhInner(c), q, {
      allowed: ['lkhNo', 'lkhDate', 'branchName', 'collName', 'status', 'closeBatchDate'],
      default: 'lkhDate', defaultOrder: 'desc', tiebreak: ['lkhNo'],
    });
    await this.attachLkhTotals(res.data);
    return res;
  }

  private async attachLkhTotals(rows: LkhRow[]) {
    const lkhs = rows.map((r) => r.lkhNo);
    if (!lkhs.length) return;
    const [total, visited] = await Promise.all([
      this.db.query<{ lkhNo: string; n: number }>(
        sql`SELECT lkh_no AS lkhNo, COUNT(*) AS n FROM inoutbnd.vmf_out_lkh_detail WHERE lkh_no IN (${join(lkhs)}) GROUP BY lkh_no`,
      ),
      this.db.query<{ lkhNo: string; n: number }>(
        sql`SELECT lkp_no AS lkhNo, COUNT(*) AS n FROM inoutbnd.vmf_in_lkh_detail WHERE lkp_no IN (${join(lkhs)}) GROUP BY lkp_no`,
      ),
    ]);
    const t = new Map(total.map((x) => [x.lkhNo, Number(x.n)]));
    const v = new Map(visited.map((x) => [x.lkhNo, Number(x.n)]));
    for (const r of rows) {
      r.totalContracts = t.get(r.lkhNo) ?? 0;
      r.visited = v.get(r.lkhNo) ?? 0;
    }
  }

  /**
   * Approve LKH seperti aplikasi lama (ApproveLKH, Docs/analisa-xpz-aplikasi-lama.md 4.1), dengan semua kontrak
   * dianggap dicentang (keputusan user 2026-12-16: tanpa DELETE, jadi tidak ada pembatalan kontrak dari sini).
   * Syarat: belum APP; close_batch = 'Y'; (Flag_Recon = 1 ATAU semua AC = 0 ATAU tidak ada pengajuan batal yang
   * menunggu — logika asli apa adanya); setiap kwitansi/komentar LKH punya SPV_comments minimal
   * WEBMON_SPV_COMMENT_MIN_CHAR (default 40) karakter.
   * Tulis (satu transaksi): header App_Status='APP', Data_Status='HOLD', lastupdate_*; SP (vmf_in_sp_detail) LKH ini
   * Val_Status='VAL', Data_Status='HOLD'.
   */
  async approveLkh(lkhNo: string, username: string) {
    assertLegacyWrite('approve-lkh');
    const [h] = await this.db.query<{ closeBatch: string | null; appStatus: string | null; flagRecon: number | null }>(
      sql`SELECT close_batch AS closeBatch, App_Status AS appStatus, Flag_Recon AS flagRecon FROM inoutbnd.vmf_in_lkh_header WHERE lkh_no = ${lkhNo}`,
    );
    if (!h) throw new NotFoundException(`LKH ${lkhNo} belum dikirim dari HP kolektor.`);
    if (h.appStatus === 'APP') throw new ConflictException(`LKH ${lkhNo} sudah di-approve.`);
    if (h.closeBatch !== 'Y') throw new ConflictException(`LKH ${lkhNo} belum close batch di aplikasi mobile.`);
    // Baris seperti grid ApproveLKH: kwitansi/komentar per kontrak LKH (outbound), AC dari inbound bila ada.
    const items = await this.db.query<{ contractNo: string; ac: number | null; cancel: string; inbound: number; spvLen: number }>(sql`
      SELECT k.contract_no AS contractNo, COALESCE(i.intr_ac, o.intr_ac) AS ac, LTRIM(RTRIM(ISNULL(k.cancel_request, ''))) AS cancel,
        CASE WHEN i.contract_no IS NULL THEN 0 ELSE 1 END AS inbound, LEN(LTRIM(RTRIM(ISNULL(k.SPV_comments, '')))) AS spvLen
      FROM inoutbnd.vmf_out_lkh_detail o
      JOIN dbo.vmf_trn_rvcoll_comment k ON k.ldv_no = o.lkh_no AND k.contract_no = o.contract_no
      LEFT JOIN inoutbnd.vmf_in_lkh_detail i ON i.lkp_no = o.lkh_no AND i.contract_no = o.contract_no
      WHERE o.lkh_no = ${lkhNo}`);
    const [{ minChar }] = await this.db.query<{ minChar: string | null }>(sql`
      SELECT (SELECT TOP 1 value1 FROM dbo.mc_mst_mobile_setup WHERE keyname = 'WEBMON_SPV_COMMENT_MIN_CHAR') AS minChar`);
    const min = Number(minChar?.trim() || 40) || 40;
    const short = items.filter((i) => i.spvLen < min).map((i) => i.contractNo);
    if (short.length) {
      throw new ConflictException(`Komentar Supervisor harus minimal ${min} karakter untuk kontrak: ${short.join(', ')}.`);
    }
    const allZero = items.every((i) => Number(i.ac ?? 0) <= 0);
    const noPendingCancel = !items.some((i) => i.cancel !== '' && i.cancel !== '2' && i.inbound);
    if (!(h.flagRecon === 1 || allZero || noPendingCancel)) {
      throw new ConflictException(`LKH ${lkhNo} belum bisa di-approve: belum direkonsiliasi kasir, ada pembayaran, dan masih ada pengajuan batal yang menunggu.`);
    }
    const [n] = await this.db.update('approve-lkh',
      sql`UPDATE inoutbnd.vmf_in_lkh_header
        SET App_Status = 'APP', Data_Status = 'HOLD', lastupdate_by = ${username.slice(0, 20)}, lastupdate_timestamp = GETDATE()
        WHERE lkh_no = ${lkhNo} AND close_batch = 'Y' AND ISNULL(App_Status, '') <> 'APP'`,
      sql`UPDATE sp SET Val_Status = 'VAL', Data_Status = 'HOLD'
        FROM inoutbnd.vmf_in_sp_detail sp
        WHERE sp.lkh_no = ${lkhNo} AND EXISTS (SELECT 1 FROM inoutbnd.vmf_out_lkh_detail o JOIN dbo.vmf_trn_rvcoll_comment k
          ON k.ldv_no = o.lkh_no AND k.contract_no = o.contract_no WHERE o.lkh_no = ${lkhNo} AND o.contract_no = sp.contract_no)`);
    if (n !== 1) throw new ConflictException(`LKH ${lkhNo} tidak bisa di-approve (statusnya baru saja berubah).`);
    this.logger.log(`LKH ${lkhNo} di-approve oleh ${username}`);
    return { lkhNo, status: 'APPROVED' as const };
  }

  /**
   * Approve CC seperti ApproveCCDetail aplikasi lama (analisa 4.4): baris vmf_in_cc_detail (cc_no + kontrak) yang
   * sudah dikirim HP, belum VAL dan belum APPROVED → doc_status='APPROVED' + lastupdate_*. Bila semua kontrak CC itu
   * (dbo.cc_list_v, cc_id) sudah APPROVED, semuanya diberi Val_Status='VAL', Data_Status='HOLD'; job VMF_INBOUND_CC
   * lalu mengirimnya ke sistem inti. Reject (DELETE) tidak dibuat.
   */
  async approveCc(ccId: string, contractNo: string, username: string) {
    assertLegacyWrite('approve-cc');
    const [r] = await this.db.query<{ val: string | null; doc: string | null }>(sql`
      SELECT TOP 1 Val_Status AS val, doc_status AS doc FROM inoutbnd.vmf_in_cc_detail WHERE cc_no = ${ccId} AND contract_no = ${contractNo}`);
    if (!r) throw new NotFoundException(`CC ${ccId} / ${contractNo} belum dikirim dari HP kolektor.`);
    if (r.val === 'VAL' || r.doc === 'APPROVED') throw new ConflictException(`CC ${ccId} / ${contractNo} sudah di-approve.`);
    const [n, validated] = await this.db.update('approve-cc',
      sql`UPDATE inoutbnd.vmf_in_cc_detail
        SET doc_status = 'APPROVED', lastupdate_by = ${username.slice(0, 20)}, lastupdate_timestamp = GETDATE()
        WHERE cc_no = ${ccId} AND contract_no = ${contractNo} AND ISNULL(Val_Status, '') <> 'VAL' AND ISNULL(doc_status, '') <> 'APPROVED'`,
      sql`UPDATE inoutbnd.vmf_in_cc_detail SET Data_Status = 'HOLD', Val_Status = 'VAL'
        WHERE cc_no = ${ccId}
          AND NOT EXISTS (SELECT 1 FROM dbo.cc_list_v v WHERE v.cc_id = ${ccId} AND ISNULL(v.doc_status, '') <> 'APPROVED')`);
    if (!n) throw new ConflictException(`CC ${ccId} / ${contractNo} tidak bisa di-approve (statusnya baru saja berubah).`);
    this.logger.log(`CC ${ccId} / ${contractNo} di-approve oleh ${username}${validated ? ` (CC divalidasi, ${validated} kontrak)` : ''}`);
    return { ccId, contractNo, status: 'APPROVED' as const, validated: validated > 0 };
  }

  /**
   * Approve SKT seperti SKTDetail aplikasi lama (analisa 4.5), untuk jaminan berstatus NEED APPROVAL:
   * collateral Val_Status='VAL', Data_Status='HOLD'; header vmf_in_skt_header Val_Status='VAL', Data_Status='HOLD',
   * fee_status = 'FAILED' bila repo_status FAILED, selain itu 'ALLOCATION'. Reject (DELETE) tidak dibuat.
   */
  async approveSkt(sktNo: string, collateralNo: string, username: string) {
    assertLegacyWrite('approve-skt');
    const ready = sql`c.Val_Status IS NULL AND (UPPER(c.repo_status) LIKE 'SUCCESS%' OR UPPER(c.repo_status) = 'FAILED'
      OR UPPER(c.repo_status) = 'PAYMENT NEGOTIATION SETTLEMENT')`;
    const [r] = await this.db.query<{ val: string | null; ready: number; header: number }>(sql`
      SELECT TOP 1 c.Val_Status AS val, CASE WHEN ${ready} THEN 1 ELSE 0 END AS ready,
        (SELECT COUNT(*) FROM inoutbnd.vmf_in_skt_header h WHERE h.skt_no = c.skt_no) AS header
      FROM inoutbnd.vmf_in_skt_collateral c WHERE c.skt_no = ${sktNo} AND c.collateral_no = ${collateralNo}`);
    if (!r) throw new NotFoundException(`SKT ${sktNo} / ${collateralNo} belum ada hasil dari eksekutor.`);
    if (r.val === 'VAL') throw new ConflictException(`SKT ${sktNo} / ${collateralNo} sudah di-approve.`);
    if (!r.ready) throw new ConflictException(`SKT ${sktNo} / ${collateralNo} belum berstatus Need Approval.`);
    if (!r.header) throw new ConflictException(`Header SKT ${sktNo} belum ada di vmf_in_skt_header.`);
    const [n] = await this.db.update('approve-skt',
      sql`UPDATE c SET Val_Status = 'VAL', Data_Status = 'HOLD'
        FROM inoutbnd.vmf_in_skt_collateral c WHERE c.skt_no = ${sktNo} AND c.collateral_no = ${collateralNo} AND ${ready}`,
      sql`UPDATE h SET val_status = 'VAL', data_status = 'HOLD',
          fee_status = CASE WHEN EXISTS (SELECT 1 FROM inoutbnd.vmf_in_skt_collateral c WHERE c.skt_no = h.skt_no
            AND c.collateral_no = ${collateralNo} AND UPPER(c.repo_status) = 'FAILED') THEN 'FAILED' ELSE 'ALLOCATION' END
        FROM inoutbnd.vmf_in_skt_header h WHERE h.skt_no = ${sktNo}`);
    if (!n) throw new ConflictException(`SKT ${sktNo} / ${collateralNo} tidak bisa di-approve (statusnya baru saja berubah).`);
    this.logger.log(`SKT ${sktNo} / ${collateralNo} di-approve oleh ${username}`);
    return { sktNo, collateralNo, status: 'APPROVED' as const };
  }

  /**
   * Re Open Batch seperti ApproveLKH lama: vmf_in_lkh_header.close_batch = 'N' (kolektor bisa close batch lagi dari HP).
   * Aplikasi lama tidak mengecek apa pun selain role; Mizuho menambah syarat: sudah close batch dan belum APP.
   * Saklar yang sama dengan Approve LKH (Security → Saklar Approve).
   */
  async reopenBatch(lkhNo: string, username: string) {
    assertLegacyWrite('approve-lkh');
    const [h] = await this.db.query<{ closeBatch: string | null; appStatus: string | null }>(
      sql`SELECT close_batch AS closeBatch, App_Status AS appStatus FROM inoutbnd.vmf_in_lkh_header WHERE lkh_no = ${lkhNo}`);
    if (!h) throw new NotFoundException(`LKH ${lkhNo} belum dikirim dari HP kolektor.`);
    if (h.appStatus === 'APP') throw new ConflictException(`LKH ${lkhNo} sudah di-approve; tidak bisa dibuka lagi.`);
    if (h.closeBatch !== 'Y') throw new ConflictException(`LKH ${lkhNo} belum close batch.`);
    const [n] = await this.db.update('approve-lkh', sql`
      UPDATE inoutbnd.vmf_in_lkh_header SET close_batch = 'N'
      WHERE lkh_no = ${lkhNo} AND close_batch = 'Y' AND ISNULL(App_Status, '') <> 'APP'`);
    if (n !== 1) throw new ConflictException(`LKH ${lkhNo}: statusnya baru saja berubah.`);
    this.logger.log(`LKH ${lkhNo} dibuka lagi (Re Open Batch) oleh ${username}`);
    return { lkhNo, closeBatch: 'N' as const };
  }

  /**
   * Cancel SKT seperti SKTCancelConfirm lama, untuk jaminan berstatus ON PROGRESS (skt_list_v):
   * header vmf_in_skt_header extends='stop', Data_Status='HOLD', Val_Status='VAL' (INSERT bila belum ada);
   * collateral vmf_in_skt_collateral repo_status='Failed', remarks='Cancel SKT from web', VAL/HOLD (INSERT dari
   * vmf_out_skt_collateral bila belum ada). Satu transaksi. Saklar Approve SKT.
   */
  async cancelSkt(sktNo: string, collateralNo: string, username: string) {
    assertLegacyWrite('approve-skt');
    const [v] = await this.db.query<{ status: string | null; assetNo: string | null }>(sql`
      SELECT TOP 1 skt_status AS status, asset_no AS assetNo FROM dbo.skt_list_v WHERE skt_no = ${sktNo} AND collateral_no = ${collateralNo}`);
    if (!v) throw new NotFoundException(`SKT ${sktNo} / ${collateralNo} tidak ditemukan.`);
    if (v.status?.toUpperCase() !== 'ON PROGRESS') throw new ConflictException(`SKT ${sktNo} / ${collateralNo} tidak berstatus On Progress.`);
    const by = username.slice(0, 20);
    const [, , updated, inserted] = await this.db.update('approve-skt',
      sql`UPDATE inoutbnd.vmf_in_skt_header SET extends = 'stop', data_status = 'HOLD', val_status = 'VAL', lastupdate_by = ${by}, lastupdate_timestamp = GETDATE()
        WHERE skt_no = ${sktNo}`,
      sql`INSERT INTO inoutbnd.vmf_in_skt_header (skt_no, extends, data_status, val_status, created_by, created_timestamp)
        SELECT ${sktNo}, 'stop', 'HOLD', 'VAL', ${by}, GETDATE()
        WHERE NOT EXISTS (SELECT 1 FROM inoutbnd.vmf_in_skt_header WHERE skt_no = ${sktNo})`,
      sql`UPDATE inoutbnd.vmf_in_skt_collateral SET repo_status = 'Failed', remarks = 'Cancel SKT from web', Val_Status = 'VAL', Data_Status = 'HOLD'
        WHERE skt_no = ${sktNo} AND collateral_no = ${collateralNo}`,
      sql`INSERT INTO inoutbnd.vmf_in_skt_collateral (asset_no, collateral_no, skt_no, created_by, created_timestamp, lastupdate_by,
          lastupdate_timestamp, collateral_name, collateral_value, currency, repo_status, remarks, Val_Status, Data_Status)
        SELECT TOP 1 o.asset_no, o.collateral_no, o.skt_no, o.created_by, o.created_timestamp, o.lastupdate_by, o.lastupdate_timestamp,
          o.collateral_name, o.collateral_value, o.currency, 'Failed', 'Cancel SKT from web', 'VAL', 'HOLD'
        FROM inoutbnd.vmf_out_skt_collateral o
        WHERE o.skt_no = ${sktNo} AND o.collateral_no = ${collateralNo}
          AND NOT EXISTS (SELECT 1 FROM inoutbnd.vmf_in_skt_collateral c WHERE c.skt_no = ${sktNo} AND c.collateral_no = ${collateralNo})`);
    if (!updated && !inserted) throw new ConflictException(`Jaminan ${collateralNo} tidak ada di data SKT keluar (vmf_out_skt_collateral).`);
    this.logger.log(`SKT ${sktNo} / ${collateralNo} dibatalkan oleh ${username}`);
    return { sktNo, collateralNo, status: 'CANCELLED' as const };
  }

  async lkhDetail(lkhNo: string): Promise<LkhDetail> {
    const [header] = await this.db.query<LkhRow>(this.lkhInner([sql`o.lkh_no = ${lkhNo}`]));
    if (!header) throw new NotFoundException(`LKH ${lkhNo} tidak ditemukan.`);
    await this.attachLkhTotals([header]);
    const rows = await this.db.query<LkhContractRow & { visited: number | boolean }>(sql`
      WITH k AS (
        SELECT contract_no, MAX(${D('promise_date')}) AS promiseDate,
          SUM(CASE WHEN cancel_request = '2' THEN 0 ELSE ISNULL(received_amt, 0) END) AS paid,
          MAX(CASE WHEN cancel_request = '2' THEN NULL ELSE NULLIF(struk_no, '') END) AS receiptNo,
          MAX(LEN(LTRIM(RTRIM(ISNULL(SPV_comments, ''))))) AS spvCommentLen
        FROM dbo.vmf_trn_rvcoll_comment WHERE ldv_no = ${lkhNo} GROUP BY contract_no
      )
      SELECT d.contract_no AS contractNo, d.cust_name AS custName, i.lkp_flag AS parameter, pm.description AS parameterDesc,
        COALESCE(k.promiseDate, ${D('i.promise_date')}) AS promiseDate,
        ISNULL(d.prnc_ambc, 0) + ISNULL(d.intr_ambc, 0) AS ambc, ${D('d.due_date')} AS dueDate,
        k.paid, k.receiptNo, k.spvCommentLen, CASE WHEN i.contract_no IS NULL THEN 0 ELSE 1 END AS visited
      FROM inoutbnd.vmf_out_lkh_detail d
      LEFT JOIN inoutbnd.vmf_in_lkh_detail i ON i.lkp_no = d.lkh_no AND i.contract_no = d.contract_no
      LEFT JOIN k ON k.contract_no = d.contract_no
      LEFT JOIN dbo.vmf_mst_parameters pm ON pm.lkp_flag = i.lkp_flag
      WHERE d.lkh_no = ${lkhNo}
      ORDER BY d.priority, d.contract_no`);
    const [{ minChar }] = await this.db.query<{ minChar: string | null }>(sql`
      SELECT (SELECT TOP 1 value1 FROM dbo.mc_mst_mobile_setup WHERE keyname = 'WEBMON_SPV_COMMENT_MIN_CHAR') AS minChar`);
    const spvMinChar = Number(minChar?.trim() || 40) || 40;
    return { header, spvMinChar, contracts: rows.map((r) => ({ ...r, visited: Boolean(r.visited) })) };
  }

  // ── Approve CC ──────────────────────────────────────────────────────
  async ccList(q: SupervisorQueryDto) {
    const c: Sql[] = [];
    if (q.branch) c.push(sql`v.branch_id = ${q.branch}`);
    if (q.collector) c.push(sql`v.coll_nik = ${q.collector}`);
    c.push(...dateRange('v.created_timestamp', q.dateFrom, q.dateTo));
    if (q.status === 'APPROVED') c.push(sql`v.Val_Status = 'VAL'`);
    if (q.status === 'NEED_APPROVAL') c.push(sql`v.Val_Status <> 'VAL' AND v.cc_no <> ''`);
    if (q.status === 'ON_PROGRESS') c.push(sql`v.cc_no = ''`);
    if (q.delivered) c.push(sql`ISNULL(v.result_status, '0') = ${q.delivered}`);
    const s = searchOf(q);
    if (s) c.push(sql`(v.cc_id LIKE ${s} OR v.contract_no LIKE ${s} OR v.cust_name LIKE ${s})`);
    const res = await this.db.page<CcRow & { delivered: number | boolean | null }>(sql`
      SELECT v.cc_id AS ccId, v.branch_name AS branchName, v.coll_nik AS collNik, v.coll_name AS collName,
        ${DT('v.created_timestamp')} AS createdAt, v.contract_no AS contractNo, v.cust_name AS custName,
        ${DT('v.send_date')} AS sendDate, v.received_by AS receivedBy,
        CASE v.result_status WHEN '1' THEN 1 WHEN '0' THEN 0 END AS delivered, v.remarks,
        CASE WHEN v.Val_Status = 'VAL' THEN 'APPROVED' WHEN v.cc_no <> '' THEN 'NEED_APPROVAL' ELSE 'ON_PROGRESS' END AS status
      FROM dbo.cc_list_v v ${where(c)}`, q, {
      allowed: ['ccId', 'branchName', 'collName', 'createdAt', 'contractNo', 'custName', 'sendDate', 'status'],
      default: 'createdAt', defaultOrder: 'desc', tiebreak: ['ccId', 'contractNo'],
    });
    return { ...res, data: res.data.map((r) => ({ ...r, delivered: r.delivered === null ? null : Boolean(r.delivered) })) };
  }

  // ── Approve SKT ─────────────────────────────────────────────────────
  async sktList(q: SupervisorQueryDto) {
    const c: Sql[] = [];
    if (q.branch) c.push(sql`s.branch_id = ${q.branch}`);
    if (q.status) c.push(sql`s.skt_status = ${q.status}`);
    c.push(...dateRange('s.effective_date', q.dateFrom, q.dateTo));
    const s = searchOf(q);
    if (s) c.push(sql`(s.skt_no LIKE ${s} OR s.contract_no LIKE ${s} OR s.cust_name LIKE ${s} OR s.mjp_name LIKE ${s} OR s.executor_name LIKE ${s})`);
    return this.db.page<SktRow>(sql`
      SELECT s.skt_no AS sktNo, s.collateral_no AS collateralNo, s.branch_name AS branchName, s.contract_no AS contractNo,
        s.cust_name AS custName, ${D('s.effective_date')} AS effectiveDate, ${D('s.expired_date')} AS expiredDate,
        CASE WHEN s.mjp_id IS NULL THEN NULL ELSE s.mjp END AS executor,
        CASE WHEN s.executor_id IS NULL THEN NULL ELSE s.executor END AS staffExecutor,
        s.repo_status AS repoStatus, s.skt_status AS status, s.external_internal AS source, s.ovd_days AS ovdDays
      FROM dbo.skt_list_v s ${where(c)}`, q, {
      allowed: ['sktNo', 'branchName', 'contractNo', 'custName', 'effectiveDate', 'expiredDate', 'status', 'ovdDays'],
      default: 'effectiveDate', defaultOrder: 'desc', tiebreak: ['sktNo', 'collateralNo'],
    });
  }

  // ── Collector Position ──────────────────────────────────────────────
  async positions(q: PositionQueryDto) {
    if (q.mode === 'history') {
      if (!q.collector) return paginated<PositionRow>([], 0, q);
      const c: Sql[] = [sql`p.coll_code = ${q.collector}`];
      if (q.date) {
        c.push(sql`p.lastupdate_timestamp >= DATEADD(hour, ${q.hourFrom}, CAST(CAST(${q.date} AS date) AS datetime2))`);
        c.push(sql`p.lastupdate_timestamp < DATEADD(hour, ${q.hourTo}, CAST(CAST(${q.date} AS date) AS datetime2))`);
      }
      return this.db.page<PositionRow>(sql`
        SELECT p.coll_code AS collNik, u.coll_name AS collName, b.branch_name AS branchName,
          ${DT('p.lastupdate_timestamp')} AS at, p.latitude, p.longitude
        FROM dbo.mc_trn_coll_pos p
        OUTER APPLY (SELECT TOP 1 coll_name, empl_branch FROM dbo.mc_mst_users WHERE coll_nik = p.coll_code) u
        LEFT JOIN dbo.vmf_mst_branch b ON b.branch_id = u.empl_branch
        ${where(c)}`, q, { allowed: ['at'], default: 'at', defaultOrder: 'desc', tiebreak: ['latitude', 'longitude'] });
    }

    // Posisi terakhir per kolektor: jumlah kolektor kecil (< 300), jadi dihitung sekali lalu diurutkan/dipotong di sini.
    const c: Sql[] = [sql`u.coll_nik IS NOT NULL AND u.coll_nik <> ''`];
    if (q.branch) c.push(sql`u.empl_branch = ${q.branch}`);
    if (q.collector) c.push(sql`u.coll_nik = ${q.collector}`);
    const s = searchOf(q);
    if (s) c.push(sql`(u.coll_nik LIKE ${s} OR u.coll_name LIKE ${s})`);
    const day = q.date
      ? sql`AND lastupdate_timestamp >= DATEADD(hour, ${q.hourFrom}, CAST(CAST(${q.date} AS date) AS datetime2))
            AND lastupdate_timestamp < DATEADD(hour, ${q.hourTo}, CAST(CAST(${q.date} AS date) AS datetime2))`
      : empty;
    const rows = await this.db.query<PositionRow>(sql`
      SELECT u.coll_nik AS collNik, u.coll_name AS collName, b.branch_name AS branchName,
        ${DT('p.lastupdate_timestamp')} AS at, p.latitude, p.longitude
      FROM (
        SELECT coll_nik, MAX(coll_name) AS coll_name, MAX(empl_branch) AS empl_branch
        FROM dbo.mc_mst_users WHERE user_type IN ('CRC', 'EXE') GROUP BY coll_nik
      ) u
      LEFT JOIN dbo.vmf_mst_branch b ON b.branch_id = u.empl_branch
      CROSS APPLY (
        SELECT TOP 1 lastupdate_timestamp, latitude, longitude FROM dbo.mc_trn_coll_pos
        WHERE coll_code = u.coll_nik ${day} ORDER BY lastupdate_timestamp DESC
      ) p
      ${where(c)}`);
    const sortKey = (['at', 'collName', 'branchName'] as const).find((k) => k === q.sort) ?? 'at';
    const dir = q.sort === sortKey ? (q.order === 'desc' ? -1 : 1) : -1;
    rows.sort((a, b) => dir * String(a[sortKey] ?? '').localeCompare(String(b[sortKey] ?? '')));
    return paginated(rows.slice(q.skip, q.skip + q.pageSize), rows.length, q);
  }

  // ── Documents (SP & CC terkirim) ────────────────────────────────────
  async documents(q: SupervisorQueryDto) {
    const c: Sql[] = [];
    if (q.docType) c.push(sql`u.docType = ${q.docType}`);
    if (q.branch) c.push(sql`u.branchId = ${q.branch}`);
    if (q.collector) c.push(sql`u.collNik = ${q.collector}`);
    if (q.status === 'VAL') c.push(sql`u.validated = 1`);
    if (q.status === 'PENDING') c.push(sql`u.validated = 0`);
    c.push(...textRange(sql`u.sendDate`, q.dateFrom, q.dateTo));
    const s = searchOf(q);
    if (s) c.push(sql`(u.docNo LIKE ${s} OR u.contractNo LIKE ${s} OR u.custName LIKE ${s} OR u.receivedBy LIKE ${s})`);
    const res = await this.db.page<DocumentRow & { branchId?: string; validated: number | boolean }>(sql`
      SELECT * FROM (
        SELECT CASE s.sp_type WHEN 'SPT' THEN 'SP3' ELSE s.sp_type END AS docType, s.letter_no AS docNo, s.lkh_no AS lkhNo,
          s.contract_no AS contractNo, d.cust_name AS custName, h.coll_nik AS collNik, h.coll_name AS collName,
          h.branch_id AS branchId, COALESCE(NULLIF(h.branch_name, ''), hb.branch_name) AS branchName, ${DT('s.send_date')} AS sendDate, s.received_by AS receivedBy,
          CASE WHEN s.Val_Status = 'VAL' THEN 1 ELSE 0 END AS validated
        FROM inoutbnd.vmf_in_sp_detail s
        LEFT JOIN inoutbnd.vmf_out_lkh_header h ON h.lkh_no = s.lkh_no
        LEFT JOIN dbo.vmf_mst_branch hb ON hb.branch_id = h.branch_id
        LEFT JOIN inoutbnd.vmf_out_lkh_detail d ON d.lkh_no = s.lkh_no AND d.contract_no = s.contract_no
        UNION ALL
        SELECT 'CC', c.cc_no, NULL, c.contract_no, c.cust_name, c.coll_nik, cu.coll_name, c.branch_id, b.branch_name,
          ${DT('c.send_date')}, c.received_by, CASE WHEN c.Val_Status = 'VAL' THEN 1 ELSE 0 END
        FROM inoutbnd.vmf_in_cc_detail c
        OUTER APPLY (SELECT TOP 1 coll_name FROM dbo.mc_mst_users WHERE coll_nik = c.coll_nik) cu
        LEFT JOIN dbo.vmf_mst_branch b ON b.branch_id = c.branch_id
      ) u ${where(c)}`, q, {
      allowed: ['docType', 'docNo', 'contractNo', 'custName', 'collName', 'branchName', 'sendDate'],
      default: 'sendDate', defaultOrder: 'desc', tiebreak: ['docNo', 'contractNo'],
    });
    return { ...res, data: res.data.map(({ branchId: _b, ...r }) => ({ ...r, validated: Boolean(r.validated) })) };
  }

  // ── Cancel Kwitansi ─────────────────────────────────────────────────
  async receipts(q: SupervisorQueryDto) {
    const c: Sql[] = [];
    if (q.branch) c.push(sql`r.branchId = ${q.branch}`);
    if (q.collector) c.push(sql`r.collNik = ${q.collector}`);
    if (q.status) c.push(sql`r.status = ${q.status}`);
    c.push(...textRange(sql`r.lkhDate`, q.dateFrom, q.dateTo));
    const s = searchOf(q);
    if (s) c.push(sql`(r.lkhNo LIKE ${s} OR r.contractNo LIKE ${s} OR r.custName LIKE ${s} OR r.receiptNo LIKE ${s})`);
    const res = await this.db.page<ReceiptRow & { branchId?: string }>(sql`
      SELECT * FROM (
        SELECT k.ldv_no AS lkhNo, ${D('h.lkh_date')} AS lkhDate, h.branch_id AS branchId, COALESCE(NULLIF(h.branch_name, ''), hb.branch_name) AS branchName,
          h.coll_nik AS collNik, h.coll_name AS collName, k.contract_no AS contractNo, d.cust_name AS custName,
          k.struk_no AS receiptNo, ISNULL(k.received_amt, 0) AS amount, k.cash_bank AS cashBank, ${DT('k.created_timestamp')} AS paidAt,
          CASE WHEN k.cancel_request = '2' THEN 'CANCELLED' WHEN k.cancel_request = '1' THEN 'REQUESTED'
               WHEN ${hasDate('k.date_reject')} THEN 'REJECTED' ELSE 'ACTIVE' END AS status,
          k.cancelled_by AS cancelledBy, NULLIF(k.cancelled_comments, '') AS comments,
          CASE WHEN ih.close_batch IS NULL AND ih.lkh_no IS NOT NULL AND ISNULL(ih.App_Status, '') <> 'APP'
            AND NOT EXISTS (SELECT 1 FROM dbo.vmf_trn_transfer t WHERE t.ldv_no = k.ldv_no AND t.contracts LIKE '%' + k.contract_no + '%')
            AND NOT EXISTS (SELECT 1 FROM dbo.vmf_trn_reconcile x WHERE x.Lkh_no = k.ldv_no AND x.Agreement_No = k.contract_no)
            THEN 1 ELSE 0 END AS canRequest
        FROM dbo.vmf_trn_rvcoll_comment k
        LEFT JOIN inoutbnd.vmf_out_lkh_header h ON h.lkh_no = k.ldv_no
        LEFT JOIN dbo.vmf_mst_branch hb ON hb.branch_id = h.branch_id
        LEFT JOIN inoutbnd.vmf_out_lkh_detail d ON d.lkh_no = k.ldv_no AND d.contract_no = k.contract_no
        LEFT JOIN inoutbnd.vmf_in_lkh_header ih ON ih.lkh_no = k.ldv_no
        WHERE k.struk_no IS NOT NULL AND k.struk_no <> ''
      ) r ${where(c)}`, q, {
      allowed: ['lkhNo', 'lkhDate', 'collName', 'contractNo', 'custName', 'receiptNo', 'amount', 'paidAt', 'status'],
      default: 'paidAt', defaultOrder: 'desc', tiebreak: ['receiptNo', 'contractNo'],
    });
    return { ...res, data: res.data.map(({ branchId: _b, ...r }) => ({ ...r, canRequest: !!r.canRequest })) };
  }
}
