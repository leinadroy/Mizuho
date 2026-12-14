import { Injectable } from '@nestjs/common';
import {
  emptyActivity, emptyMetrics,
  type BranchTargetRow, type CollectionMetrics, type CollectorPerformanceRow, type DailyMonitoringResult, type DashboardResult,
  type FieldActivity, type FieldMonitoringRow, type HpStatus, type LkhHistoryRow, type NationalResult, type NationalRow,
} from '@mizuho/shared';
import { d, dateRange, dt, LegacyDbService, nextDay, raw, sql, where, type Sql } from '../../legacy/legacy-db.service.js';
import type { SupervisorQueryDto } from '../supervisor/supervisor.dto.js';

const METRIC_KEYS = ['assigned', 'visited', 'paidContracts', 'targetAmount', 'collected'] as const;
const ACTIVITY_KEYS = Object.keys(emptyActivity()) as (keyof FieldActivity)[];

/** Angka dari SQL Server (int/decimal/bigint/null) → number. */
const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

function metricsOf<T extends object>(r: T): T & CollectionMetrics {
  const out = { ...r } as Record<string, unknown>;
  // Nominal dibulatkan ke rupiah (AMBC di sistem inti bisa punya sen).
  for (const k of METRIC_KEYS) out[k] = Math.round(num(out[k]));
  return out as T & CollectionMetrics;
}

function sum<T extends object, K extends keyof T>(rows: T[], keys: readonly K[], start: Pick<T, K>): Pick<T, K> {
  const out = { ...start };
  for (const r of rows) for (const k of keys) (out[k] as number) += Number(r[k]) || 0;
  return out;
}

/**
 * Dashboard dari database aplikasi lama (baca saja).
 * Target = kontrak & AMBC di LKH; realisasi = hasil kunjungan (vmf_in_lkh_detail) & pembayaran (vmf_trn_rvcoll_comment).
 */
@Injectable()
export class DashboardService {
  constructor(private readonly db: LegacyDbService) {}

  /** Rentang tanggal; bila kosong pakai tanggal LKH terakhir yang ada datanya (bukan hari ini, yang bisa kosong). */
  private async range(q: SupervisorQueryDto): Promise<{ dateFrom: string; dateTo: string }> {
    if (q.dateFrom || q.dateTo) return { dateFrom: q.dateFrom ?? q.dateTo!, dateTo: q.dateTo ?? q.dateFrom! };
    const [r] = await this.db.query<{ last: string | null }>(sql`
      SELECT ${d('MAX(lkh_date)')} AS last FROM inoutbnd.vmf_out_lkh_header WHERE lkh_date < DATEADD(day, 1, GETDATE())`);
    const last = r?.last ?? new Date().toISOString().slice(0, 10);
    return { dateFrom: last, dateTo: last };
  }

  /** Metrik penagihan dikelompokkan per `group` (kolom dari header LKH `h`). */
  private metrics(select: Sql, group: Sql, conds: Sql[]) {
    const c = where(conds);
    return sql`
      SELECT ${select},
        COUNT(*) AS assigned, COUNT(i.contract_no) AS visited,
        SUM(CASE WHEN k.paid > 0 THEN 1 ELSE 0 END) AS paidContracts,
        SUM(ISNULL(dd.prnc_ambc, 0) + ISNULL(dd.intr_ambc, 0)) AS targetAmount, SUM(ISNULL(k.paid, 0)) AS collected
      FROM inoutbnd.vmf_out_lkh_header h
      JOIN inoutbnd.vmf_out_lkh_detail dd ON dd.lkh_no = h.lkh_no
      LEFT JOIN inoutbnd.vmf_in_lkh_detail i ON i.lkp_no = dd.lkh_no AND i.contract_no = dd.contract_no
      LEFT JOIN (
        SELECT ldv_no, contract_no, SUM(CASE WHEN cancel_request = '2' THEN 0 ELSE ISNULL(received_amt, 0) END) AS paid
        FROM dbo.vmf_trn_rvcoll_comment
        WHERE ldv_no IN (SELECT h.lkh_no FROM inoutbnd.vmf_out_lkh_header h ${c})
        GROUP BY ldv_no, contract_no
      ) k ON k.ldv_no = dd.lkh_no AND k.contract_no = dd.contract_no
      ${c}
      GROUP BY ${group}`;
  }

  private baseConds(q: SupervisorQueryDto, r: { dateFrom: string; dateTo: string }): Sql[] {
    const c: Sql[] = [...dateRange('h.lkh_date', r.dateFrom, r.dateTo)];
    if (q.branch) c.push(sql`h.branch_id = ${q.branch}`);
    if (q.collector) c.push(sql`h.coll_nik = ${q.collector}`);
    return c;
  }

  // ── Daily Target (per cabang) ───────────────────────────────────────
  async target(q: SupervisorQueryDto): Promise<DashboardResult<BranchTargetRow>> {
    const r = await this.range(q);
    const rows = await this.db.query<BranchTargetRow>(sql`
      SELECT m.*, COALESCE(b.branch_name, m.hb) AS branchName FROM (
        ${this.metrics(sql`h.branch_id AS branchId, MAX(h.branch_name) AS hb, COUNT(DISTINCT h.coll_nik) AS collectors`, sql`h.branch_id`, this.baseConds(q, r))}
      ) m LEFT JOIN dbo.vmf_mst_branch b ON b.branch_id = m.branchId
      ORDER BY m.targetAmount DESC`);
    const data = rows.map((x) => {
      const { hb: _hb, ...rest } = metricsOf(x as BranchTargetRow & { hb?: string });
      return { ...rest, collectors: num(rest.collectors) };
    });
    return { ...r, rows: data, total: sum(data, METRIC_KEYS, emptyMetrics()) };
  }

  // ── Collector Performance (per kolektor) ────────────────────────────
  async performance(q: SupervisorQueryDto): Promise<DashboardResult<CollectorPerformanceRow>> {
    const r = await this.range(q);
    const rows = await this.db.query<CollectorPerformanceRow>(sql`
      SELECT m.*, COALESCE(b.branch_name, m.hb) AS branchName FROM (
        ${this.metrics(
          sql`h.coll_nik AS collNik, MAX(h.coll_name) AS collName, MAX(h.branch_id) AS branchId, MAX(h.branch_name) AS hb, COUNT(DISTINCT h.lkh_no) AS lkhs`,
          sql`h.coll_nik`, this.baseConds(q, r),
        )}
      ) m LEFT JOIN dbo.vmf_mst_branch b ON b.branch_id = m.branchId
      ORDER BY m.collected DESC, m.targetAmount DESC`);
    const data = rows.map((x) => {
      const { hb: _hb, branchId: _b, ...rest } = metricsOf(x as CollectorPerformanceRow & { hb?: string; branchId?: string });
      return { ...rest, lkhs: num(rest.lkhs) };
    });
    return { ...r, rows: data, total: sum(data, METRIC_KEYS, emptyMetrics()) };
  }

  // ── LKH History (satu kolektor, per LKH) ────────────────────────────
  async lkhHistory(q: SupervisorQueryDto): Promise<DashboardResult<LkhHistoryRow>> {
    if (!q.collector) {
      const r = await this.range(q);
      return { ...r, rows: [], total: emptyMetrics() };
    }
    // Bawaan: 30 hari terakhir sampai LKH terakhir kolektor ini.
    let r: { dateFrom: string; dateTo: string };
    if (q.dateFrom || q.dateTo) r = await this.range(q);
    else {
      const [x] = await this.db.query<{ last: string | null; first: string | null }>(sql`
        SELECT ${d('MAX(lkh_date)')} AS last, ${d('DATEADD(day, -29, MAX(lkh_date))')} AS first
        FROM inoutbnd.vmf_out_lkh_header WHERE coll_nik = ${q.collector}`);
      const today = new Date().toISOString().slice(0, 10);
      r = { dateFrom: x?.first ?? today, dateTo: x?.last ?? today };
    }
    const rows = await this.db.query<LkhHistoryRow>(sql`
      SELECT m.*, CASE WHEN ih.App_Status = 'APP' THEN 'APPROVED' WHEN ih.close_batch = 'Y' THEN 'NEED_APPROVAL' ELSE 'OPEN' END AS status
      FROM (
        ${this.metrics(sql`h.lkh_no AS lkhNo, ${d('MAX(h.lkh_date)')} AS lkhDate`, sql`h.lkh_no`, this.baseConds(q, r))}
      ) m LEFT JOIN inoutbnd.vmf_in_lkh_header ih ON ih.lkh_no = m.lkhNo
      ORDER BY m.lkhDate, m.lkhNo`);
    const data = rows.map((x) => metricsOf(x));
    return { ...r, rows: data, total: sum(data, METRIC_KEYS, emptyMetrics()) };
  }

  // ── Collection Mobile Daily Monitoring ──────────────────────────────
  /** Aktivitas & hasil per petugas lapangan pada satu tanggal; `branch` kosong = semua cabang. */
  private async field(date: string, branch?: string): Promise<FieldMonitoringRow[]> {
    const day = (col: string) => [sql`${raw(col)} >= ${date}`, sql`${raw(col)} < ${nextDay(date)}`];
    const userConds: Sql[] = [sql`u.coll_nik <> ''`, sql`ISNULL(u.user_status, '') <> 'N'`, sql`u.user_type IN ('CRC', 'EXE', 'ARH', 'SPV')`];
    if (branch) userConds.push(sql`u.empl_branch = ${branch}`);
    const lkhDay = [...day('h.lkh_date')];

    const [users, tasks, coll, letters, lettersDone, cc, ccDone, skt, repo, paid] = await Promise.all([
      this.db.query<{ nik: string; name: string | null; jabatan: string | null; branchName: string | null }>(sql`
        SELECT u.coll_nik AS nik, MAX(u.coll_name) AS name,
          MAX(COALESCE(NULLIF(u.jabatan, ''), CASE u.user_type WHEN 'EXE' THEN 'EXECUTOR' ELSE u.user_type END)) AS jabatan,
          MAX(b.branch_name) AS branchName
        FROM dbo.mc_mst_users u LEFT JOIN dbo.vmf_mst_branch b ON b.branch_id = u.empl_branch
        ${where(userConds)} GROUP BY u.coll_nik`),
      // Aktivitas HP: login, ambil/kirim data, close batch (dbo.mc_task_log).
      this.db.query<{ nik: string; first: string; last: string; lastCode: string; minutes: number }>(sql`
        SELECT t.user_code AS nik, ${dt('MIN(t.task_date)')} AS first, ${dt('MAX(t.task_date)')} AS last,
          MAX(CASE WHEN t.rn = 1 THEN t.task_code END) AS lastCode, DATEDIFF(minute, MIN(t.task_date), MAX(t.task_date)) AS minutes
        FROM (
          SELECT user_code, task_code, task_date, ROW_NUMBER() OVER (PARTITION BY user_code ORDER BY task_date DESC) AS rn
          FROM dbo.mc_task_log ${where(day('task_date'))}
        ) t GROUP BY t.user_code`),
      this.db.query<{ nik: string } & CollectionMetrics>(this.metrics(sql`h.coll_nik AS nik`, sql`h.coll_nik`, lkhDay)),
      this.db.query<{ nik: string; n: number }>(sql`
        SELECT h.coll_nik AS nik, COUNT(*) AS n FROM inoutbnd.vmf_out_sp_detail s
        JOIN inoutbnd.vmf_out_lkh_header h ON h.lkh_no = s.lkh_no ${where(lkhDay)} GROUP BY h.coll_nik`),
      this.db.query<{ nik: string; n: number }>(sql`
        SELECT h.coll_nik AS nik, COUNT(*) AS n FROM inoutbnd.vmf_in_sp_detail s
        JOIN inoutbnd.vmf_out_lkh_header h ON h.lkh_no = s.lkh_no ${where(day('s.send_date'))} GROUP BY h.coll_nik`),
      this.db.query<{ nik: string; n: number }>(sql`
        SELECT coll_nik AS nik, COUNT(*) AS n FROM inoutbnd.vmf_out_cc_header ${where(day('created_timestamp'))} GROUP BY coll_nik`),
      this.db.query<{ nik: string; n: number }>(sql`
        SELECT coll_nik AS nik, COUNT(*) AS n FROM inoutbnd.vmf_in_cc_detail
        ${where([...day('send_date'), sql`result_status = '1'`])} GROUP BY coll_nik`),
      this.db.query<{ nik: string; n: number }>(sql`
        SELECT coll_nik AS nik, COUNT(DISTINCT skt_no) AS n FROM inoutbnd.vmf_out_skt_header
        WHERE effective_date < ${nextDay(date)} AND expired_date >= ${date} GROUP BY coll_nik`),
      this.db.query<{ nik: string; n: number }>(sql`
        SELECT sh.coll_nik AS nik, COUNT(*) AS n FROM inoutbnd.vmf_in_skt_collateral k
        OUTER APPLY (SELECT TOP 1 coll_nik FROM inoutbnd.vmf_out_skt_header x WHERE x.skt_no = k.skt_no) sh
        ${where([...day('k.created_timestamp'), sql`k.repo_status = 'Success Repo'`])} GROUP BY sh.coll_nik`),
      this.db.query<{ nik: string; amount: number; n: number }>(sql`
        SELECT h.coll_nik AS nik, SUM(k.received_amt) AS amount, COUNT(*) AS n FROM dbo.vmf_trn_rvcoll_comment k
        JOIN inoutbnd.vmf_out_lkh_header h ON h.lkh_no = k.ldv_no
        ${where([...day('k.created_timestamp'), sql`k.received_amt > 0`, sql`ISNULL(k.cancel_request, '') <> '2'`])}
        GROUP BY h.coll_nik`),
    ]);

    const byNik = <T extends { nik: string }>(xs: T[]) => new Map(xs.map((x) => [x.nik, x]));
    const T = byNik(tasks), C = byNik(coll), P = byNik(paid);
    const counts = Object.fromEntries(
      Object.entries({ letters, lettersDone, cc, ccDone, skt, repo }).map(([k, xs]) => [k, new Map(xs.map((x) => [x.nik, num(x.n)]))]),
    ) as Record<'letters' | 'lettersDone' | 'cc' | 'ccDone' | 'skt' | 'repo', Map<string, number>>;
    const n = (k: keyof typeof counts, nik: string) => counts[k].get(nik) ?? 0;

    return users.map((u): FieldMonitoringRow => {
      const t = T.get(u.nik);
      const c = C.get(u.nik);
      const hpStatus: HpStatus = !t ? 'INACTIVE' : t.lastCode === 'T_05' ? 'CLOSED' : 'ACTIVE';
      return {
        ...u,
        hpStatus, lastActivity: t ? TASK_LABEL[t.lastCode] ?? t.lastCode : null,
        lastActivityAt: t?.last ?? null, firstActivityAt: t?.first ?? null, activeMinutes: num(t?.minutes),
        collectionAssigned: num(c?.assigned), collectionVisited: num(c?.visited),
        letterAssigned: n('letters', u.nik), letterDelivered: n('lettersDone', u.nik),
        ccAssigned: n('cc', u.nik), ccDelivered: n('ccDone', u.nik),
        sktAssigned: n('skt', u.nik), repossessed: n('repo', u.nik),
        installmentReceived: num(P.get(u.nik)?.amount), installmentCount: num(P.get(u.nik)?.n),
      };
    });
  }

  async dailyMonitoring(q: SupervisorQueryDto): Promise<DailyMonitoringResult> {
    const { dateFrom: date } = await this.range({ ...q, dateTo: undefined } as SupervisorQueryDto);
    const rows = (await this.field(date, q.branch)).sort(
      (a, b) => (a.hpStatus === 'INACTIVE' ? 1 : 0) - (b.hpStatus === 'INACTIVE' ? 1 : 0)
        || b.collectionAssigned - a.collectionAssigned || String(a.name).localeCompare(String(b.name)),
    );
    return { date, rows, total: sum(rows, ACTIVITY_KEYS, emptyActivity()) };
  }

  // ── National Collection Monitoring (per jabatan) ────────────────────
  async national(q: SupervisorQueryDto): Promise<NationalResult> {
    const { dateFrom: date } = await this.range({ ...q, dateTo: undefined } as SupervisorQueryDto);
    const field = await this.field(date);
    const groups = new Map<string, FieldMonitoringRow[]>();
    for (const r of field) {
      const k = r.jabatan ?? '(tanpa jabatan)';
      groups.set(k, [...(groups.get(k) ?? []), r]);
    }
    const make = (jabatan: string, rs: FieldMonitoringRow[]): NationalRow => ({
      jabatan, employees: rs.length, inactive: rs.filter((r) => r.hpStatus === 'INACTIVE').length,
      ...sum(rs, ACTIVITY_KEYS, emptyActivity()),
    });
    const rows = [...groups].map(([k, rs]) => make(k, rs)).sort((a, b) => b.employees - a.employees);
    return { date, rows, total: make('Total', field) };
  }
}

const TASK_LABEL: Record<string, string> = {
  T_01: 'Login', T_02: 'Ambil data', T_04: 'Kirim data', T_05: 'Close batch',
  T_20: 'Ganti password', T_21: 'Salah password', T_22: 'Ambil data master',
};
