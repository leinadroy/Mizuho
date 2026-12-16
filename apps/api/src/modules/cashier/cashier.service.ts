import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { ReconcileLkh, ReconcileLkhItem, ReceiptPrint, ReconcileRow, ReconcileSummary } from '@mizuho/shared';
import { assertLegacyWrite, d, dt, LegacyDbService, legacyWriteEnabled, like, nextDay, sql, where, type Sql } from '../../legacy/legacy-db.service.js';
import type { SupervisorQueryDto } from '../supervisor/supervisor.dto.js';

/**
 * Rekonsiliasi kasir: setiap kwitansi kolektor (vmf_trn_rvcoll_comment, ada no. kwitansi) dipasangkan dengan hasil
 * rekon kasir (vmf_trn_reconcile, kunci LKH + kontrak). Rekon baru per LKH: `reconcileLkhSave` (fitur tulis `reconcile`).
 */
@Injectable()
export class CashierService {
  private readonly logger = new Logger('Reconcile');

  constructor(private readonly db: LegacyDbService) {}

  writeStatus() {
    return { enabled: legacyWriteEnabled('reconcile') };
  }

  /**
   * Sesi kasir untuk rekon, seperti GetCashierStatus aplikasi lama: vmf_out_cashier dengan empl_nik = user login,
   * cashier_status OPEN, dibuka hari ini.
   */
  private async cashierSession(username: string) {
    const [c] = await this.db.query<{ cashierNo: string }>(sql`
      SELECT TOP 1 cashier_no AS cashierNo FROM dbo.vmf_out_cashier
      WHERE empl_nik = ${username} AND cashier_status = 'OPEN' AND CAST(date_open AS date) = CAST(GETDATE() AS date)
      ORDER BY date_open DESC`);
    return c ?? null;
  }

  /** Kwitansi satu LKH untuk rekon (received_amt > 0, tidak dibatalkan/diajukan batal) + status kasir user. */
  async reconcileLkh(lkhNo: string, username: string): Promise<ReconcileLkh> {
    const [h] = await this.db.query<{
      lkhNo: string; collNik: string | null; collName: string | null; branchName: string | null; flagRecon: number | null; appStatus: string | null;
    }>(sql`
      SELECT TOP 1 h.lkh_no AS lkhNo, o.coll_nik AS collNik, o.coll_name AS collName,
        COALESCE(NULLIF(o.branch_name, ''), b.branch_name) AS branchName, h.Flag_Recon AS flagRecon, h.App_Status AS appStatus
      FROM inoutbnd.vmf_in_lkh_header h
      LEFT JOIN inoutbnd.vmf_out_lkh_header o ON o.lkh_no = h.lkh_no
      LEFT JOIN dbo.vmf_mst_branch b ON b.branch_id = o.branch_id
      WHERE h.lkh_no = ${lkhNo}`);
    if (!h) throw new NotFoundException(`LKH ${lkhNo} belum dikirim dari HP (tidak ada di vmf_in_lkh_header).`);
    const rows = await this.db.query<ReconcileLkhItem>(sql`
      SELECT k.contract_no AS contractNo, NULLIF(k.struk_no, '') AS receiptNo, d.cust_name AS custName,
        ISNULL(k.received_amt, 0) AS received, ISNULL(k.ambc, 0) AS ambc,
        CASE LTRIM(RTRIM(ISNULL(k.cash_bank, ''))) WHEN '1' THEN 'CASH' WHEN '2' THEN 'BANK'
          ELSE CASE WHEN EXISTS (SELECT 1 FROM dbo.vmf_trn_transfer t WHERE t.ldv_no = k.ldv_no AND t.contracts LIKE '%' + k.contract_no + '%')
            THEN 'BANK' ELSE 'CASH' END END AS cashBank,
        rc.diff_value AS corrAmount, NULLIF(rc.Remarks, '') AS notes
      FROM dbo.vmf_trn_rvcoll_comment k
      LEFT JOIN inoutbnd.vmf_out_lkh_detail d ON d.lkh_no = k.ldv_no AND d.contract_no = k.contract_no
      OUTER APPLY (SELECT TOP 1 x.diff_value, x.Remarks FROM dbo.vmf_trn_reconcile x WHERE x.Lkh_no = k.ldv_no AND x.Agreement_No = k.contract_no ORDER BY x.id DESC) rc
      WHERE k.ldv_no = ${lkhNo} AND k.received_amt > 0 AND ISNULL(k.cancel_request, '') = ''
      ORDER BY k.inst_no, k.contract_no`);
    const cashier = await this.cashierSession(username.slice(0, 20));
    // Setoran transfer pertama LKH (Penerimaan Cash/Bank di layar dan Tanda Terima lama).
    const [t] = await this.db.query<{ cash: unknown; bank: unknown }>(sql`
      SELECT TOP 1 balance_cash AS cash, balance_bank AS bank FROM dbo.vmf_trn_transfer WHERE ldv_no = ${lkhNo} ORDER BY transfer_date`);
    const n = (v: unknown) => Number(v ?? 0);
    return {
      lkhNo: h.lkhNo, collNik: h.collNik, collName: h.collName, branchName: h.branchName, reconciled: h.flagRecon === 1,
      approved: h.appStatus === 'APP', transferCash: n(t?.cash), transferBank: n(t?.bank),
      cashierNo: cashier?.cashierNo ?? null,
      items: rows.map((r) => ({ ...r, received: n(r.received), ambc: n(r.ambc), corrAmount: r.corrAmount == null ? null : n(r.corrAmount) })),
    };
  }

  /**
   * Rekon satu LKH sekaligus, sama dengan CashierReconcile aplikasi lama (Docs/analisa-xpz-aplikasi-lama.md 4.3):
   * per kwitansi INSERT vmf_trn_reconcile (Cashier_No = sesi kasir user yang OPEN hari ini, Cash_Amount = nominal
   * kwitansi, diff_value = jumlah dari kasir, Remarks = catatan (wajib bila beda), IS_OBLIGATION/IS_BYTG = '1' bila
   * kwitansi > AMBC), lalu vmf_in_lkh_header.Flag_Recon = 1. Satu transaksi. Fitur tulis `reconcile`.
   */
  async reconcileLkhSave(lkhNo: string, items: { contractNo: string; corrAmount: number; note: string }[], username: string) {
    assertLegacyWrite('reconcile');
    const by = username.slice(0, 20);
    const lkh = await this.reconcileLkh(lkhNo, by);
    if (lkh.reconciled) throw new ConflictException(`LKH ${lkhNo} sudah direkonsiliasi.`);
    if (!lkh.cashierNo) throw new BadRequestException('Kasir Anda belum dibuka hari ini di sistem inti (vmf_out_cashier). Buka kasir dulu.');
    if (!lkh.items.length) throw new BadRequestException(`LKH ${lkhNo} tidak punya kwitansi untuk direkon.`);
    const byContract = new Map(items.map((i) => [i.contractNo, i]));
    if (byContract.size !== items.length || lkh.items.some((r) => !byContract.has(r.contractNo)) || items.length !== lkh.items.length) {
      throw new ConflictException('Daftar kwitansi LKH ini baru saja berubah. Muat ulang lalu coba lagi.');
    }
    const missing = lkh.items.filter((r) => {
      const i = byContract.get(r.contractNo)!;
      return Math.round(i.corrAmount) !== Math.round(r.received) && !i.note.trim();
    });
    if (missing.length) throw new BadRequestException(`Catatan wajib diisi bila jumlah beda: ${missing.map((r) => r.receiptNo ?? r.contractNo).join(', ')}.`);
    const inserts = lkh.items.map((r) => {
      const i = byContract.get(r.contractNo)!;
      const flag = r.received > r.ambc ? '1' : '0';
      return sql`
        INSERT INTO dbo.vmf_trn_reconcile (Cashier_No, Agreement_No, Value_Date, col_nik, Cash_Amount, Receipt_No, Remarks,
          IS_BYTG, IS_OBLIGATION, Data_Status, created_by, created_date, Lkh_no, diff_value, Parameter)
        SELECT ${lkh.cashierNo}, ${r.contractNo}, GETDATE(), ${lkh.collNik ?? ''}, ${r.received}, ${r.receiptNo ?? ''}, ${i.note.trim()},
          ${flag}, ${flag}, 'HOLD', ${by}, GETDATE(), ${lkhNo}, ${Math.round(i.corrAmount)}, 'Reconcile'
        WHERE NOT EXISTS (SELECT 1 FROM inoutbnd.vmf_in_lkh_header h WHERE h.lkh_no = ${lkhNo} AND h.Flag_Recon = 1)`;
    });
    const counts = await this.db.update('reconcile', ...inserts,
      sql`UPDATE inoutbnd.vmf_in_lkh_header SET Flag_Recon = 1 WHERE lkh_no = ${lkhNo} AND ISNULL(Flag_Recon, 0) <> 1`);
    if (counts.some((c) => c !== 1)) throw new ConflictException(`LKH ${lkhNo}: statusnya baru saja berubah.`);
    this.logger.log(`Rekon LKH ${lkhNo} (${lkh.items.length} kwitansi) oleh ${username}, kasir ${lkh.cashierNo}`);
    return { cashierNo: lkh.cashierNo, receipts: lkh.items.length };
  }

  /**
   * Tukar Cash/Bank satu kwitansi, seperti tombol ToggleCB di CashierReconcile lama: cash_bank '1' (cash) ↔ '2' (bank),
   * date_change_cb = sekarang. Nilai sekarang dihitung sama seperti daftar (kosong → bank bila ada di vmf_trn_transfer).
   * Tambahan Mizuho: LKH belum APP. Fitur tulis `reconcile`.
   */
  async toggleCashBank(lkhNo: string, contractNo: string, username: string) {
    assertLegacyWrite('reconcile');
    const lkh = await this.reconcileLkh(lkhNo, username);
    if (lkh.approved) throw new ConflictException(`LKH ${lkhNo} sudah di-approve.`);
    const item = lkh.items.find((i) => i.contractNo === contractNo);
    if (!item) throw new NotFoundException(`Kwitansi ${contractNo} tidak ada di daftar rekon LKH ${lkhNo}.`);
    const next = item.cashBank === 'BANK' ? '1' : '2';
    const [n] = await this.db.update('reconcile', sql`
      UPDATE dbo.vmf_trn_rvcoll_comment SET cash_bank = ${next}, date_change_cb = GETDATE()
      WHERE ldv_no = ${lkhNo} AND contract_no = ${contractNo} AND received_amt > 0 AND ISNULL(cancel_request, '') = ''`);
    if (n !== 1) throw new ConflictException(`Kwitansi ${contractNo}: datanya baru saja berubah.`);
    this.logger.log(`Cash/Bank ${lkhNo} / ${contractNo} → ${next === '1' ? 'CASH' : 'BANK'} oleh ${username}`);
    return { contractNo, cashBank: next === '1' ? 'CASH' as const : 'BANK' as const };
  }

  /** Data Tanda Terima (PrintTandaTerima lama), hanya untuk LKH yang sudah direkon. Baca saja. */
  async receiptPrint(lkhNo: string, username: string): Promise<ReceiptPrint> {
    const lkh = await this.reconcileLkh(lkhNo, username);
    if (!lkh.reconciled) throw new ConflictException(`LKH ${lkhNo} belum direkonsiliasi; Tanda Terima belum bisa dicetak.`);
    const [u] = await this.db.query<{ name: string | null }>(sql`
      SELECT TOP 1 coll_name AS name FROM dbo.mc_mst_users WHERE user_id = ${username.slice(0, 20)}`);
    const [{ now }] = await this.db.query<{ now: string }>(sql`SELECT ${dt('GETDATE()')} AS now`);
    return { ...lkh, cashierId: username, cashierName: u?.name ?? null, printedAt: now };
  }

  private base() {
    return sql`
      SELECT
        CASE WHEN k.cancel_request = '2' THEN 'CANCELLED' WHEN rc.id IS NOT NULL THEN 'RECONCILED' ELSE 'PENDING' END AS status,
        k.ldv_no AS lkhNo, ${d('h.lkh_date')} AS lkhDate, h.branch_id AS branchId,
        COALESCE(NULLIF(h.branch_name, ''), hb.branch_name) AS branchName, h.coll_nik AS collNik, h.coll_name AS collName,
        k.contract_no AS contractNo, ld.cust_name AS custName, NULLIF(k.struk_no, '') AS receiptNo,
        CASE LTRIM(RTRIM(ISNULL(k.cash_bank, ''))) WHEN '1' THEN 'CASH' WHEN '2' THEN 'BANK'
          ELSE CASE WHEN EXISTS (SELECT 1 FROM dbo.vmf_trn_transfer t WHERE t.ldv_no = k.ldv_no AND t.contracts LIKE '%' + k.contract_no + '%')
            THEN 'BANK' ELSE 'CASH' END END AS cashBank, COALESCE(i.lkp_flag, NULLIF(rc.Parameter, '')) AS parameter,
        pm.description AS parameterDesc, ld.prnc_ambc + ld.intr_ambc AS ambc,
        ISNULL(k.received_amt, 0) AS receivedAmt, ${dt('k.created_timestamp')} AS paidAt,
        rc.diff_value AS reconAmount, CASE WHEN rc.id IS NOT NULL THEN ISNULL(k.received_amt, 0) - ISNULL(rc.diff_value, 0) END AS difference, NULLIF(rc.Remarks, '') AS notes,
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
