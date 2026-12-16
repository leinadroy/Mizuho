import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { assertLegacyWrite, LegacyDbService, legacyWriteEnabled, sql } from '../../legacy/legacy-db.service.js';

/**
 * Batal kwitansi di dbo.vmf_trn_rvcoll_comment, sama dengan aplikasi lama (RequestCancelReceipt /
 * ApproveCancelReceipt, lihat Docs/analisa-xpz-aplikasi-lama.md 4.2). Fitur tulis `cancel-receipt`.
 * - SPV mengajukan: LKH belum close batch (`close_batch` NULL) dan belum APP, kontrak tidak ada di vmf_trn_transfer,
 *   belum diajukan/dibatalkan → cancel_request='1', SPV_NIK, cancelled_comments (wajib), cancelled_by NULL,
 *   date_request, lastupdate_by.
 * - SPV menarik pengajuan (cancel_request='1') → cancel_request NULL, date_reject, SPV_NIK, cancelled_comments.
 * - Admin menyetujui (cancel_request='1') → '2', ADM_NIK, cancelled_comments (wajib, boleh diubah), cancelled_by NULL,
 *   date_approve. Admin tidak menolak; yang menarik pengajuan adalah SPV.
 * Tambahan Mizuho: kwitansi yang sudah direkonsiliasi kasir tidak bisa diajukan.
 * `SPV_comments` TIDAK disentuh: itu komentar kunjungan yang disyaratkan Approve LKH.
 */
@Injectable()
export class ReceiptCancelService {
  private readonly logger = new Logger('CancelKwitansi');

  constructor(private readonly db: LegacyDbService) {}

  writeStatus() {
    return { enabled: legacyWriteEnabled('cancel-receipt') };
  }

  private async receipt(lkhNo: string, contractNo: string) {
    const [r] = await this.db.query<{
      receiptNo: string | null; req: string; closeBatch: string | null; appStatus: string | null; transfer: number; recon: number;
    }>(sql`
      SELECT TOP 1 NULLIF(k.struk_no, '') AS receiptNo, LTRIM(RTRIM(ISNULL(k.cancel_request, ''))) AS req,
        h.close_batch AS closeBatch, h.App_Status AS appStatus,
        (SELECT COUNT(*) FROM dbo.vmf_trn_transfer t WHERE t.ldv_no = k.ldv_no AND t.contracts LIKE '%' + k.contract_no + '%') AS transfer,
        (SELECT COUNT(*) FROM dbo.vmf_trn_reconcile x WHERE x.Lkh_no = k.ldv_no AND x.Agreement_No = k.contract_no) AS recon
      FROM dbo.vmf_trn_rvcoll_comment k
      LEFT JOIN inoutbnd.vmf_in_lkh_header h ON h.lkh_no = k.ldv_no
      WHERE k.ldv_no = ${lkhNo} AND k.contract_no = ${contractNo}`);
    if (!r) throw new NotFoundException(`Kwitansi LKH ${lkhNo} / kontrak ${contractNo} tidak ditemukan.`);
    return { ...r, label: r.receiptNo ?? contractNo };
  }

  async request(lkhNo: string, contractNo: string, note: string, username: string) {
    assertLegacyWrite('cancel-receipt');
    const r = await this.receipt(lkhNo, contractNo);
    if (r.req === '2') throw new ConflictException(`Kwitansi ${r.label} sudah dibatalkan.`);
    if (r.req === '1') throw new ConflictException(`Kwitansi ${r.label} sudah diajukan batal, menunggu persetujuan admin.`);
    if (r.appStatus === 'APP') throw new ConflictException(`LKH ${lkhNo} sudah di-approve; kwitansinya tidak bisa diajukan batal.`);
    if (r.closeBatch != null) throw new ConflictException(`LKH ${lkhNo} sudah close batch; kwitansinya tidak bisa diajukan batal.`);
    if (r.transfer) throw new ConflictException(`Kontrak ${contractNo} sudah masuk transfer setoran; tidak bisa diajukan batal.`);
    if (r.recon) throw new ConflictException(`Kwitansi ${r.label} sudah direkonsiliasi kasir; tidak bisa diajukan batal.`);
    const by = username.slice(0, 20);
    const [n] = await this.db.update('cancel-receipt', sql`
      UPDATE k
      SET cancel_request = '1', SPV_NIK = ${by}, cancelled_comments = ${note}, cancelled_by = NULL,
        date_request = GETDATE(), lastupdate_by = ${by}
      FROM dbo.vmf_trn_rvcoll_comment k
      WHERE k.ldv_no = ${lkhNo} AND k.contract_no = ${contractNo} AND ISNULL(k.cancel_request, '') NOT IN ('1', '2')
        AND EXISTS (SELECT 1 FROM inoutbnd.vmf_in_lkh_header h WHERE h.lkh_no = k.ldv_no AND h.close_batch IS NULL AND ISNULL(h.App_Status, '') <> 'APP')
        AND NOT EXISTS (SELECT 1 FROM dbo.vmf_trn_transfer t WHERE t.ldv_no = k.ldv_no AND t.contracts LIKE '%' + k.contract_no + '%')
        AND NOT EXISTS (SELECT 1 FROM dbo.vmf_trn_reconcile x WHERE x.Lkh_no = k.ldv_no AND x.Agreement_No = k.contract_no)`);
    if (!n) throw new ConflictException(`Kwitansi ${r.label} tidak bisa diajukan batal (statusnya baru saja berubah).`);
    this.logger.log(`Batal kwitansi ${r.label} (${lkhNo} / ${contractNo}) diajukan oleh ${username}`);
    return { status: 'REQUESTED' as const };
  }

  /** SPV menarik pengajuannya sendiri (di aplikasi lama: centang "batal" di Request Cancel). */
  async withdraw(lkhNo: string, contractNo: string, note: string, username: string) {
    assertLegacyWrite('cancel-receipt');
    const r = await this.receipt(lkhNo, contractNo);
    if (r.req !== '1') throw new ConflictException(`Kwitansi ${r.label} tidak sedang diajukan batal.`);
    const by = username.slice(0, 20);
    const [n] = await this.db.update('cancel-receipt', sql`
      UPDATE dbo.vmf_trn_rvcoll_comment
      SET cancel_request = NULL, date_reject = GETDATE(), SPV_NIK = ${by}, cancelled_comments = ${note}, cancelled_by = NULL,
        lastupdate_by = ${by}
      WHERE ldv_no = ${lkhNo} AND contract_no = ${contractNo} AND cancel_request = '1'`);
    if (!n) throw new ConflictException(`Kwitansi ${r.label}: statusnya baru saja berubah.`);
    this.logger.log(`Pengajuan batal ${r.label} (${lkhNo} / ${contractNo}) ditarik oleh ${username}`);
    return { status: 'WITHDRAWN' as const };
  }

  /** Admin menyetujui pengajuan batal. */
  async approve(lkhNo: string, contractNo: string, note: string, username: string) {
    assertLegacyWrite('cancel-receipt');
    const r = await this.receipt(lkhNo, contractNo);
    if (r.req !== '1') throw new ConflictException(`Kwitansi ${r.label} tidak sedang diajukan batal.`);
    if (!note) throw new BadRequestException('Catatan wajib diisi.');
    const by = username.slice(0, 20);
    const [n] = await this.db.update('cancel-receipt', sql`
      UPDATE dbo.vmf_trn_rvcoll_comment
      SET cancel_request = '2', ADM_NIK = ${by}, cancelled_comments = ${note}, cancelled_by = NULL,
        date_approve = GETDATE(), lastupdate_by = ${by}
      WHERE ldv_no = ${lkhNo} AND contract_no = ${contractNo} AND cancel_request = '1'`);
    if (!n) throw new ConflictException(`Kwitansi ${r.label}: statusnya baru saja berubah.`);
    this.logger.log(`Batal kwitansi ${r.label} (${lkhNo} / ${contractNo}) disetujui oleh ${username}`);
    return { status: 'APPROVED' as const };
  }
}
