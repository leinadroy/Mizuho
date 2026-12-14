import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { paginated } from '../../common/list-query.dto.js';
import { REPORT_EXPORT_LIMIT, reportBySlug, type ReportDef } from '@mizuho/shared';
import { d, dateRange, dt, LegacyDbService, like, raw, sql, where, type PageSort, type Sql } from '../../legacy/legacy-db.service.js';
import type { SupervisorQueryDto } from '../supervisor/supervisor.dto.js';

/** Satu nama per NIK (tabel user lama bisa punya beberapa baris per NIK). */
const USERS = sql`(SELECT coll_nik, MAX(coll_name) AS coll_name, MAX(empl_branch) AS empl_branch FROM dbo.mc_mst_users WHERE coll_nik <> '' GROUP BY coll_nik)`;
/** Nama cabang dari header LKH, atau dari master cabang bila kosong. */
const BRANCH_NAME = (h: string, b: string) => raw(`COALESCE(NULLIF(${h}.branch_name, ''), ${b}.branch_name)`);

const searchOf = (q: SupervisorQueryDto) => (q.search?.trim() ? like(q.search.trim()) : undefined);

/** Query laporan: SELECT tanpa ORDER BY, alias kolom = `key` kolom di definisi laporan (packages/shared/src/reports.ts). */
type Builder = (q: SupervisorQueryDto) => Sql | null;

/**
 * Laporan dari database aplikasi lama (baca saja). Tabel di web dan file Excel memakai query yang sama.
 * Filter tanggal dipasang pada kolom aslinya (bukan teks hasil CONVERT) supaya index tetap terpakai.
 */
@Injectable()
export class ReportsService {
  constructor(private readonly db: LegacyDbService) {}

  private readonly builders: Record<string, Builder> = {
    // ── LKH Report ────────────────────────────────────────────────────
    lkh: (q) => {
      const c: Sql[] = [];
      if (q.branch) c.push(sql`h.branch_id = ${q.branch}`);
      if (q.collector) c.push(sql`h.coll_nik = ${q.collector}`);
      c.push(...dateRange('h.lkh_date', q.dateFrom, q.dateTo));
      const s = searchOf(q);
      if (s) c.push(sql`(h.lkh_no LIKE ${s} OR d.contract_no LIKE ${s} OR d.cust_name LIKE ${s})`);
      return sql`
        SELECT ${d('h.lkh_date')} AS lkhDate, h.lkh_no AS lkhNo,
          CASE WHEN ih.App_Status = 'APP' THEN 'Approved' WHEN ih.close_batch = 'Y' THEN 'Need Approval' ELSE 'Open' END AS lkhStatus,
          ${BRANCH_NAME('h', 'hb')} AS branchName, h.coll_nik AS collNik, h.coll_name AS collName,
          d.contract_no AS contractNo, d.cust_name AS custName, d.ovd, ${d('d.due_date')} AS dueDate,
          ISNULL(d.prnc_ambc, 0) + ISNULL(d.intr_ambc, 0) AS ambc, ISNULL(d.prnc_ac, 0) + ISNULL(d.intr_ac, 0) AS ac,
          i.lkp_flag AS parameter, pm.description AS parameterDesc,
          COALESCE(k.promiseDate, ${d('i.promise_date')}) AS promiseDate, k.paid, k.receiptNo, k.visitedAt
        FROM inoutbnd.vmf_out_lkh_header h
        JOIN inoutbnd.vmf_out_lkh_detail d ON d.lkh_no = h.lkh_no
        LEFT JOIN inoutbnd.vmf_in_lkh_header ih ON ih.lkh_no = h.lkh_no
        LEFT JOIN inoutbnd.vmf_in_lkh_detail i ON i.lkp_no = d.lkh_no AND i.contract_no = d.contract_no
        LEFT JOIN dbo.vmf_mst_parameters pm ON pm.lkp_flag = i.lkp_flag
        LEFT JOIN dbo.vmf_mst_branch hb ON hb.branch_id = h.branch_id
        LEFT JOIN (
          SELECT ldv_no, contract_no, ${d('MAX(promise_date)')} AS promiseDate, ${dt('MAX(created_timestamp)')} AS visitedAt,
            SUM(CASE WHEN cancel_request = '2' THEN 0 ELSE ISNULL(received_amt, 0) END) AS paid,
            MAX(CASE WHEN cancel_request = '2' THEN NULL ELSE NULLIF(struk_no, '') END) AS receiptNo
          FROM dbo.vmf_trn_rvcoll_comment GROUP BY ldv_no, contract_no
        ) k ON k.ldv_no = d.lkh_no AND k.contract_no = d.contract_no
        ${where(c)}`;
    },

    // ── Assignment Report ─────────────────────────────────────────────
    assignment: (q) => {
      const c: Sql[] = [];
      if (q.branch) c.push(sql`h.branch_id = ${q.branch}`);
      if (q.collector) c.push(sql`h.coll_nik = ${q.collector}`);
      c.push(...dateRange('h.lkh_date', q.dateFrom, q.dateTo));
      const s = searchOf(q);
      if (s) c.push(sql`(h.lkh_no LIKE ${s} OR d.contract_no LIKE ${s} OR d.cust_name LIKE ${s})`);
      return sql`
        SELECT ${d('h.lkh_date')} AS lkhDate, h.lkh_no AS lkhNo, ${BRANCH_NAME('h', 'hb')} AS branchName,
          h.coll_nik AS collNik, h.coll_name AS collName, d.contract_no AS contractNo, d.cust_name AS custName,
          NULLIF(LTRIM(CONCAT(d.alamat_tagih,
            CASE WHEN d.rt <> '' THEN ' RT ' + d.rt END, CASE WHEN d.rw <> '' THEN ' RW ' + d.rw END,
            CASE WHEN d.kelurahan <> '' THEN ', ' + d.kelurahan END, CASE WHEN d.kecamatan <> '' THEN ', ' + d.kecamatan END,
            CASE WHEN d.kode_pos <> '' THEN ' ' + d.kode_pos END)), '') AS address,
          COALESCE(NULLIF(d.mobile_phone1, ''), NULLIF(d.mobile_phone2, '')) AS phone, d.unit_mobil AS unit,
          d.tenor, d.inst_no AS instNo, d.angsuran AS installment, d.ovd, ${d('d.due_date')} AS dueDate,
          ISNULL(d.prnc_ambc, 0) + ISNULL(d.intr_ambc, 0) AS ambc, ISNULL(d.prnc_ac, 0) + ISNULL(d.intr_ac, 0) AS ac,
          d.prnc_ots AS outstanding, d.tren_bucket AS bucket
        FROM inoutbnd.vmf_out_lkh_header h
        JOIN inoutbnd.vmf_out_lkh_detail d ON d.lkh_no = h.lkh_no
        LEFT JOIN dbo.vmf_mst_branch hb ON hb.branch_id = h.branch_id
        ${where(c)}`;
    },

    // ── Sent Documents (SP, CC, SKT) ──────────────────────────────────
    'sent-documents': (q) => {
      const c: Sql[] = [];
      if (q.docType === 'SP') c.push(sql`u.docType LIKE 'SP%'`);
      else if (q.docType) c.push(sql`u.docType = ${q.docType}`);
      if (q.branch) c.push(sql`u.branchId = ${q.branch}`);
      if (q.collector) c.push(sql`u.collNik = ${q.collector}`);
      c.push(...dateRange('u.sendAt', q.dateFrom, q.dateTo));
      const s = searchOf(q);
      if (s) c.push(sql`(u.docNo LIKE ${s} OR u.contractNo LIKE ${s} OR u.custName LIKE ${s} OR u.receivedBy LIKE ${s})`);
      return sql`
        SELECT u.docType, u.docNo, ${dt('u.sendAt')} AS sendDate, u.lkhNo, u.contractNo, u.custName, u.collNik,
          us.coll_name AS collName, b.branch_name AS branchName, u.receivedBy,
          CASE WHEN u.valStatus = 'VAL' THEN 'Validated' ELSE 'Pending' END AS docStatus
        FROM (
          SELECT CASE s.sp_type WHEN 'SPT' THEN 'SP3' ELSE s.sp_type END AS docType, s.letter_no AS docNo, s.send_date AS sendAt,
            s.lkh_no AS lkhNo, s.contract_no AS contractNo, ld.cust_name AS custName, h.coll_nik AS collNik, h.branch_id AS branchId,
            s.received_by AS receivedBy, s.Val_Status AS valStatus
          FROM inoutbnd.vmf_in_sp_detail s
          LEFT JOIN inoutbnd.vmf_out_lkh_header h ON h.lkh_no = s.lkh_no
          LEFT JOIN inoutbnd.vmf_out_lkh_detail ld ON ld.lkh_no = s.lkh_no AND ld.contract_no = s.contract_no
          UNION ALL
          SELECT 'CC', c.cc_no, c.send_date, NULL, c.contract_no, c.cust_name, c.coll_nik, c.branch_id, c.received_by, c.Val_Status
          FROM inoutbnd.vmf_in_cc_detail c
          UNION ALL
          SELECT 'SKT', k.skt_no, k.created_timestamp, NULL, sh.contract_no, sh.cust_name, sh.coll_nik, sh.branch_id,
            NULLIF(k.bastk_no, ''), k.Val_Status
          FROM inoutbnd.vmf_in_skt_collateral k
          OUTER APPLY (SELECT TOP 1 contract_no, cust_name, coll_nik, branch_id FROM inoutbnd.vmf_out_skt_header x WHERE x.skt_no = k.skt_no) sh
        ) u
        LEFT JOIN ${USERS} us ON us.coll_nik = u.collNik
        LEFT JOIN dbo.vmf_mst_branch b ON b.branch_id = u.branchId
        ${where(c)}`;
    },

    // ── Field Collector Location ──────────────────────────────────────
    'collector-location': (q) => {
      if (!q.collector) return null;
      const c: Sql[] = [sql`p.coll_code = ${q.collector}`, ...dateRange('p.lastupdate_timestamp', q.dateFrom, q.dateTo)];
      return sql`
        SELECT ${dt('p.lastupdate_timestamp')} AS at, p.coll_code AS collNik, u.coll_name AS collName,
          b.branch_name AS branchName, p.latitude, p.longitude
        FROM dbo.mc_trn_coll_pos p
        LEFT JOIN ${USERS} u ON u.coll_nik = p.coll_code
        LEFT JOIN dbo.vmf_mst_branch b ON b.branch_id = u.empl_branch
        ${where(c)}`;
    },

    // ── Location Photo (foto kunjungan selain CC dan SKT) ─────────────
    'location-photo': (q) => {
      const c = this.photoConds(q, sql`p.photo_id NOT LIKE 'foto[_]cc%' AND p.photo_id NOT LIKE 'poa[_]cc%' AND p.photo_id NOT LIKE 'foto[_]repo%'`);
      if (q.photoType) c.push(sql`p.label = ${q.photoType}`);
      const s = searchOf(q);
      if (s) c.push(sql`(p.ldv_no LIKE ${s} OR p.contract_no LIKE ${s} OR ld.cust_name LIKE ${s})`);
      return sql`
        SELECT ${dt('p.created_timestamp')} AS takenAt, p.label, p.ldv_no AS lkhNo, p.contract_no AS contractNo,
          ld.cust_name AS custName, p.coll_code AS collNik, u.coll_name AS collName, b.branch_name AS branchName,
          p.latitude, p.longitude, p.distance_meters AS distance, p.distance_status AS distanceStatus, p.filename
        FROM dbo.mc_trn_photo p
        LEFT JOIN inoutbnd.vmf_out_lkh_detail ld ON ld.lkh_no = p.ldv_no AND ld.contract_no = p.contract_no
        LEFT JOIN ${USERS} u ON u.coll_nik = p.coll_code
        LEFT JOIN dbo.vmf_mst_branch b ON b.branch_id = p.office_code
        ${where(c)}`;
    },

    // ── CC Photo ──────────────────────────────────────────────────────
    'cc-photo': (q) => {
      const c = this.photoConds(q, sql`(p.photo_id LIKE 'foto[_]cc%' OR p.photo_id LIKE 'poa[_]cc%')`);
      const s = searchOf(q);
      if (s) c.push(sql`(cc.cc_no LIKE ${s} OR p.contract_no LIKE ${s} OR cc.cust_name LIKE ${s})`);
      return sql`
        SELECT ${dt('p.created_timestamp')} AS takenAt, p.label, cc.cc_no AS ccNo, p.contract_no AS contractNo,
          cc.cust_name AS custName, p.coll_code AS collNik, u.coll_name AS collName, b.branch_name AS branchName,
          p.latitude, p.longitude, p.distance_meters AS distance, p.filename
        FROM dbo.mc_trn_photo p
        LEFT JOIN (
          SELECT contract_no, MAX(cc_no) AS cc_no, MAX(cust_name) AS cust_name FROM inoutbnd.vmf_in_cc_detail GROUP BY contract_no
        ) cc ON cc.contract_no = p.contract_no
        LEFT JOIN ${USERS} u ON u.coll_nik = p.coll_code
        LEFT JOIN dbo.vmf_mst_branch b ON b.branch_id = p.office_code
        ${where(c)}`;
    },

    // ── SKT Photo (eksekutor internal: mc_trn_photo, mitra eksternal: mjp.mjp_photo) ──
    'skt-photo': (q) => {
      const c: Sql[] = [];
      if (q.branch) c.push(sql`x.branchId = ${q.branch}`);
      if (q.collector) c.push(sql`x.collNik = ${q.collector}`);
      c.push(...dateRange('x.takenTs', q.dateFrom, q.dateTo));
      const s = searchOf(q);
      if (s) c.push(sql`(x.sktNo LIKE ${s} OR x.contractNo LIKE ${s} OR x.custName LIKE ${s})`);
      return sql`
        SELECT ${dt('x.takenTs')} AS takenAt, x.label, x.sktNo, x.contractNo, x.custName, x.executor,
          x.collNik, u.coll_name AS collName, b.branch_name AS branchName, x.latitude, x.longitude, x.filename
        FROM (
          SELECT p.created_timestamp AS takenTs, p.label, sh.skt_no AS sktNo, p.contract_no AS contractNo, sh.cust_name AS custName,
            'Internal' AS executor, p.coll_code AS collNik, p.office_code AS branchId, p.latitude, p.longitude, p.filename
          FROM dbo.mc_trn_photo p
          -- Satu kontrak bisa punya banyak SKT: pilih yang masa berlakunya mencakup tanggal foto, lalu yang terbaru.
          OUTER APPLY (
            SELECT TOP 1 h.skt_no, h.cust_name FROM inoutbnd.vmf_out_skt_header h
            WHERE h.contract_no = p.contract_no
            ORDER BY CASE WHEN p.created_timestamp >= h.effective_date AND p.created_timestamp < DATEADD(day, 1, h.expired_date) THEN 0 ELSE 1 END,
              h.effective_date DESC
          ) sh
          WHERE p.photo_id LIKE 'foto[_]repo%'
          UNION ALL
          SELECT m.created_timestamp, m.label,
            CASE WHEN CHARINDEX('_', m.ldv_no) > 0 THEN LEFT(m.ldv_no, CHARINDEX('_', m.ldv_no) - 1) ELSE m.ldv_no END,
            m.contract_no, NULL, 'Mitra (MJP)', m.coll_code, m.office_code, m.latitude, m.longitude, m.filename
          FROM mjp.mjp_photo m
        ) x
        LEFT JOIN ${USERS} u ON u.coll_nik = x.collNik
        LEFT JOIN dbo.vmf_mst_branch b ON b.branch_id = x.branchId
        ${where(c)}`;
    },
  };

  /** Filter umum laporan foto (tabel mc_trn_photo, index pada created_timestamp). */
  private photoConds(q: SupervisorQueryDto, kind: Sql): Sql[] {
    const c: Sql[] = [kind];
    if (q.branch) c.push(sql`p.office_code = ${q.branch}`);
    if (q.collector) c.push(sql`p.coll_code = ${q.collector}`);
    c.push(...dateRange('p.created_timestamp', q.dateFrom, q.dateTo));
    return c;
  }

  private resolve(slug: string, q: SupervisorQueryDto): { def: ReportDef; inner: Sql | null; sort: PageSort } {
    const def = reportBySlug(slug);
    const build = def && this.builders[def.slug];
    if (!def || !build) throw new NotFoundException(`Laporan ${slug} tidak ada.`);
    const sortable = def.columns.filter((c) => c.sortable).map((c) => c.key);
    const tiebreak = def.columns.map((c) => c.key).filter((k) => ['lkhNo', 'contractNo', 'docNo', 'filename', 'latitude', 'longitude'].includes(k));
    return {
      def, inner: build(q),
      sort: { allowed: sortable, default: def.defaultSort, defaultOrder: 'desc', tiebreak },
    };
  }

  def(slug: string): ReportDef {
    const def = reportBySlug(slug);
    if (!def) throw new NotFoundException(`Laporan ${slug} tidak ada.`);
    return def;
  }

  async list(slug: string, q: SupervisorQueryDto) {
    const { inner, sort } = this.resolve(slug, q);
    if (!inner) return paginated<Record<string, unknown>>([], 0, q);
    const res = await this.db.page<Record<string, unknown>>(inner, q, sort);
    return { ...res, data: res.data.map(plain) };
  }

  /** File Excel berisi semua baris sesuai filter (maks. REPORT_EXPORT_LIMIT), kolom sama dengan tabel di web. */
  async excel(slug: string, q: SupervisorQueryDto): Promise<{ filename: string; buffer: Buffer; truncated: boolean }> {
    const { def, inner, sort } = this.resolve(slug, q);
    if (!inner) throw new BadRequestException('Pilih kolektor dulu untuk laporan ini.');
    const rows = (await this.db.rows<Record<string, unknown>>(inner, q, sort, REPORT_EXPORT_LIMIT + 1)).map(plain);
    const truncated = rows.length > REPORT_EXPORT_LIMIT;

    const wb = new ExcelJS.Workbook();
    wb.creator = 'Mizuho';
    const ws = wb.addWorksheet(def.title.slice(0, 31), { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.columns = def.columns.map((c) => ({
      header: c.label, key: c.key,
      width: Math.min(45, Math.max(c.label.length + 2, c.type === 'datetime' ? 19 : c.type === 'date' ? 12 : 14)),
      style: c.type === 'money' ? { numFmt: '#,##0' } : {},
    }));
    ws.getRow(1).font = { bold: true };
    ws.addRows(rows.slice(0, REPORT_EXPORT_LIMIT));
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: def.columns.length } };
    if (truncated) {
      ws.addRow([]);
      ws.addRow([`Dipotong: hanya ${REPORT_EXPORT_LIMIT.toLocaleString('id-ID')} baris pertama. Persempit filter untuk mengunduh sisanya.`]);
    }
    const stamp = new Date().toISOString().slice(0, 10);
    return { filename: `${def.slug}-${stamp}.xlsx`, buffer: Buffer.from(await wb.xlsx.writeBuffer()), truncated };
  }
}

/** Angka dari SQL Server (decimal/bigint) → number biasa, supaya JSON dan Excel sama-sama berupa angka. */
function plain(r: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(r)) {
    out[k] = typeof v === 'bigint' ? Number(v) : v !== null && typeof v === 'object' && 'toNumber' in v ? Number(v as never) : v;
  }
  return out;
}
