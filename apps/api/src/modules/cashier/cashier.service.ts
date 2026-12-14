import { Injectable } from '@nestjs/common';
import type { ReconcileRow, ReconcileSummary } from '@mizuho/shared';
import { d, dt, LegacyDbService, like, nextDay, sql, where, type Sql } from '../../legacy/legacy-db.service.js';
import type { SupervisorQueryDto } from '../supervisor/supervisor.dto.js';

/**
 * Rekonsiliasi kasir (baca saja): setiap kwitansi kolektor (vmf_trn_rvcoll_comment, ada no. kwitansi) dipasangkan
 * dengan hasil rekon kasir (vmf_trn_reconcile, kunci LKH + kontrak). Input rekon masih di aplikasi lama.
 */
@Injectable()
export class CashierService {
  constructor(private readonly db: LegacyDbService) {}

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
