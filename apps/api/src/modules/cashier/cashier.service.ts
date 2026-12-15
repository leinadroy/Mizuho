import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { ReconcileRow, ReconcileSummary } from '@mizuho/shared';
import { assertLegacyWrite, d, dt, LegacyDbService, legacyWriteEnabled, like, nextDay, sql, where, type Sql } from '../../legacy/legacy-db.service.js';
import type { SupervisorQueryDto } from '../supervisor/supervisor.dto.js';

/**
 * Rekonsiliasi kasir: setiap kwitansi kolektor (vmf_trn_rvcoll_comment, ada no. kwitansi) dipasangkan dengan hasil
 * rekon kasir (vmf_trn_reconcile, kunci LKH + kontrak). Rekon baru: lihat `reconcileOne` (fitur tulis `reconcile`).
 */
@Injectable()
export class CashierService {
  private readonly logger = new Logger('Reconcile');

  constructor(private readonly db: LegacyDbService) {}

  writeStatus() {
    return { enabled: legacyWriteEnabled('reconcile') };
  }

  /**
   * Rekon satu kwitansi (aturan disetujui user 2026-12-15, dari data lama + job VMF_INBOUND_PAYMENT):
   * INSERT vmf_trn_reconcile dengan Cashier_No = sesi kasir OPEN di core (vmf_out_cashier) untuk cabang LKH (milik
   * user ini diutamakan), Value_Date/created_date = sekarang, col_nik = kolektor LKH, Cash_Amount = uang yang diterima
   * kasir, diff_value = nominal kwitansi, Receipt_No, Remarks, Parameter='Reconcile', Data_Status='HOLD'.
   * Job lama mengirimnya ke sistem inti setelah LKH di-approve; selisih (Cash_Amount <> diff_value) diberi catatan
   * reversal oleh job itu. Kwitansi batal / sedang diajukan batal / sudah direkon ditolak.
   */
  async reconcileOne(lkhNo: string, contractNo: string, amount: number, note: string, username: string) {
    assertLegacyWrite('reconcile');
    const [r] = await this.db.query<{
      receiptNo: string | null; received: number | null; req: string; collNik: string | null; branchId: string | null; recon: number;
    }>(sql`
      SELECT TOP 1 NULLIF(k.struk_no, '') AS receiptNo, k.received_amt AS received, ISNULL(k.cancel_request, '') AS req,
        h.coll_nik AS collNik, h.branch_id AS branchId,
        (SELECT COUNT(*) FROM dbo.vmf_trn_reconcile x WHERE x.Lkh_no = k.ldv_no AND x.Agreement_No = k.contract_no) AS recon
      FROM dbo.vmf_trn_rvcoll_comment k
      LEFT JOIN inoutbnd.vmf_out_lkh_header h ON h.lkh_no = k.ldv_no
      WHERE k.ldv_no = ${lkhNo} AND k.contract_no = ${contractNo}`);
    if (!r?.receiptNo) throw new NotFoundException(`Kwitansi LKH ${lkhNo} / kontrak ${contractNo} tidak ditemukan.`);
    if (r.recon) throw new ConflictException(`Kwitansi ${r.receiptNo} sudah direkonsiliasi.`);
    if (r.req === '2') throw new ConflictException(`Kwitansi ${r.receiptNo} sudah dibatalkan.`);
    if (r.req) throw new ConflictException(`Kwitansi ${r.receiptNo} sedang diajukan batal; tunggu keputusan admin.`);
    if (!r.branchId) throw new BadRequestException(`Cabang LKH ${lkhNo} tidak diketahui.`);
    const by = username.slice(0, 20);
    const [cashier] = await this.db.query<{ cashierNo: string }>(sql`
      SELECT TOP 1 cashier_no AS cashierNo FROM dbo.vmf_out_cashier
      WHERE cashier_status = 'OPEN' AND cashier_no LIKE ${`${r.branchId}.%`}
      ORDER BY CASE WHEN created_by = ${by} THEN 0 ELSE 1 END, date_open DESC`);
    if (!cashier) throw new BadRequestException(`Belum ada sesi kasir OPEN di sistem inti untuk cabang ${r.branchId}. Buka kasir dulu.`);
    const received = Math.round(Number(r.received ?? 0));
    const [n] = await this.db.update('reconcile', sql`
      INSERT INTO dbo.vmf_trn_reconcile (Cashier_No, Agreement_No, Value_Date, col_nik, Cash_Amount, Receipt_No, Remarks,
        IS_BYTG, IS_OBLIGATION, Data_Status, created_by, created_date, Lkh_no, diff_value, Parameter)
      SELECT ${cashier.cashierNo}, ${contractNo}, GETDATE(), ${r.collNik ?? ''}, ${amount}, ${r.receiptNo}, ${note},
        '0', '0', 'HOLD', ${by}, GETDATE(), ${lkhNo}, ${received}, 'Reconcile'
      WHERE NOT EXISTS (SELECT 1 FROM dbo.vmf_trn_reconcile x WHERE x.Lkh_no = ${lkhNo} AND x.Agreement_No = ${contractNo})
        AND EXISTS (SELECT 1 FROM dbo.vmf_trn_rvcoll_comment k WHERE k.ldv_no = ${lkhNo} AND k.contract_no = ${contractNo}
          AND ISNULL(k.cancel_request, '') = '')`);
    if (!n) throw new ConflictException(`Kwitansi ${r.receiptNo}: statusnya baru saja berubah.`);
    this.logger.log(`Rekon ${r.receiptNo} (${lkhNo} / ${contractNo}) oleh ${username}: kasir ${cashier.cashierNo}, ${amount} vs kwitansi ${received}`);
    return { cashierNo: cashier.cashierNo, amount, received, difference: amount - received };
  }

  private base() {
    return sql`
      SELECT
        CASE WHEN k.cancel_request = '2' THEN 'CANCELLED' WHEN rc.id IS NOT NULL THEN 'RECONCILED' ELSE 'PENDING' END AS status,
        k.ldv_no AS lkhNo, ${d('h.lkh_date')} AS lkhDate, h.branch_id AS branchId,
        COALESCE(NULLIF(h.branch_name, ''), hb.branch_name) AS branchName, h.coll_nik AS collNik, h.coll_name AS collName,
        k.contract_no AS contractNo, ld.cust_name AS custName, NULLIF(k.struk_no, '') AS receiptNo,
        NULLIF(k.cash_bank, '') AS cashBank, COALESCE(i.lkp_flag, NULLIF(rc.Parameter, '')) AS parameter,
        pm.description AS parameterDesc, ld.prnc_ambc + ld.intr_ambc AS ambc,
        ISNULL(k.received_amt, 0) AS receivedAmt, ${dt('k.created_timestamp')} AS paidAt,
        rc.Cash_Amount AS reconAmount, rc.diff_value AS difference, NULLIF(rc.Remarks, '') AS notes,
        rc.Cashier_No AS cashierNo, ${dt('rc.created_date')} AS reconciledAt
      FROM dbo.vmf_trn_rvcoll_comment k
      LEFT JOIN inoutbnd.vmf_out_lkh_header h ON h.lkh_no = k.ldv_no
      LEFT JOIN dbo.vmf_mst_branch hb ON hb.branch_id = h.branch_id
      LEFT JOIN inoutbnd.vmf_out_lkh_detail ld ON ld.lkh_no = k.ldv_no AND ld.contract_no = k.contract_no
      LEFT JOIN inoutbnd.vmf_in_lkh_detail i ON i.lkp_no = k.ldv_no AND i.contract_no = k.contract_no
      OUTER APPLY (SELECT TOP 1 * FROM dbo.vmf_trn_reconcile x WHERE x.Lkh_no = k.ldv_no AND x.Agreement_No = k.contract_no ORDER BY x.id DESC) rc
      LEFT JOIN dbo.vmf_mst_parameters pm ON pm.lkp_flag = COALESCE(i.lkp_flag, NULLIF(rc.Parameter, ''))
      WHERE k.struk_no <> '' OR k.received_amt > 0`;
  }

  private conds(q: SupervisorQueryDto): Sql[] {
    const c: Sql[] = [];
    if (q.branch) c.push(sql`r.branchId = ${q.branch}`);
    if (q.collector) c.push(sql`r.collNik = ${q.collector}`);
    if (q.status) c.push(sql`r.status = ${q.status}`);
    if (q.dateFrom) c.push(sql`r.lkhDate >= ${q.dateFrom}`);
    if (q.dateTo) c.push(sql`r.lkhDate < ${nextDay(q.dateTo)}`);
    const s = q.search?.trim() ? like(q.search.trim()) : undefined;
    if (s) c.push(sql`(r.lkhNo LIKE ${s} OR r.contractNo LIKE ${s} OR r.custName LIKE ${s} OR r.receiptNo LIKE ${s})`);
    return c;
  }

  async reconcile(q: SupervisorQueryDto) {
    const c = this.conds(q);
    const [list, [summary]] = await Promise.all([
      this.db.page<ReconcileRow & { branchId?: string }>(sql`SELECT * FROM (${this.base()}) r ${where(c)}`, q, {
        allowed: ['status', 'lkhNo', 'lkhDate', 'collName', 'contractNo', 'custName', 'receiptNo', 'receivedAmt', 'reconAmount', 'difference', 'paidAt', 'reconciledAt'],
        default: 'paidAt', defaultOrder: 'desc', tiebreak: ['lkhNo', 'contractNo'],
      }),
      // Kwitansi batal tidak ikut dijumlah (nominalnya dikirim 0 ke sistem inti).
      this.db.query<ReconcileSummary>(sql`
        SELECT COUNT(*) AS receipts,
          ISNULL(SUM(CASE WHEN r.status <> 'CANCELLED' AND r.cashBank LIKE 'C%' THEN r.receivedAmt END), 0) AS cash,
          ISNULL(SUM(CASE WHEN r.status <> 'CANCELLED' AND r.cashBank LIKE 'B%' THEN r.receivedAmt END), 0) AS bank,
          ISNULL(SUM(CASE WHEN r.status <> 'CANCELLED' THEN r.receivedAmt END), 0) AS received,
          SUM(CASE WHEN r.status = 'RECONCILED' THEN 1 ELSE 0 END) AS reconciled,
          ISNULL(SUM(r.reconAmount), 0) AS reconAmount, ISNULL(SUM(r.difference), 0) AS difference
        FROM (${this.base()}) r ${where(c)}`),
    ]);
    const n = (v: unknown) => Number(v ?? 0);
    return {
      ...list,
      data: list.data.map(({ branchId: _b, ...r }) => ({
        ...r, receivedAmt: n(r.receivedAmt), ambc: r.ambc == null ? null : n(r.ambc),
        reconAmount: r.reconAmount == null ? null : n(r.reconAmount), difference: r.difference == null ? null : n(r.difference),
      })),
      summary: Object.fromEntries(Object.entries(summary).map(([k, v]) => [k, n(v)])) as unknown as ReconcileSummary,
    };
  }
}
