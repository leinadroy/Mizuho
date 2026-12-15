import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { assertLegacyWrite, LegacyDbService, legacyWriteEnabled, sql } from '../../legacy/legacy-db.service.js';

/**
 * Batal kwitansi di dbo.vmf_trn_rvcoll_comment (aturan disetujui user 2026-12-15, fitur tulis `cancel-receipt`):
 * - SPV mengajukan: kwitansi aktif (cancel_request kosong) dan belum direkonsiliasi kasir → cancel_request='1',
 *   date_request, spv_nik, SPV_comments (date_approve/date_reject dikosongkan, jadi kwitansi yang pernah ditolak bisa
 *   diajukan lagi).
 * - Admin menyetujui → cancel_request='2', date_approve, ADM_NIK (kwitansi tidak lagi dikirim sebagai PAY ke sistem inti).
 * - Admin menolak → cancel_request kosong, date_reject, ADM_NIK.
 * NIK yang dicatat = username Mizuho (user aplikasi lama login dengan user_id = NIK).
 */
@Injectable()
export class ReceiptCancelService {
  private readonly logger = new Logger('CancelKwitansi');

  constructor(private readonly db: LegacyDbService) {}

  writeStatus() {
    return { enabled: legacyWriteEnabled('cancel-receipt') };
  }

  private async receipt(lkhNo: string, contractNo: string) {
    const [r] = await this.db.query<{ receiptNo: string | null; req: string | null; recon: number }>(sql`
      SELECT TOP 1 NULLIF(k.struk_no, '') AS receiptNo, ISNULL(k.cancel_request, '') AS req,
        (SELECT COUNT(*) FROM dbo.vmf_trn_reconcile x WHERE x.Lkh_no = k.ldv_no AND x.Agreement_No = k.contract_no) AS recon
      FROM dbo.vmf_trn_rvcoll_comment k WHERE k.ldv_no = ${lkhNo} AND k.contract_no = ${contractNo}`);
    if (!r?.receiptNo) throw new NotFoundException(`Kwitansi LKH ${lkhNo} / kontrak ${contractNo} tidak ditemukan.`);
    return r;
  }

  async request(lkhNo: string, contractNo: string, comment: string, username: string) {
    assertLegacyWrite('cancel-receipt');
    const r = await this.receipt(lkhNo, contractNo);
    if (r.req === '2') throw new ConflictException(`Kwitansi ${r.receiptNo} sudah dibatalkan.`);
    if (r.req) throw new ConflictException(`Kwitansi ${r.receiptNo} sudah diajukan batal, menunggu persetujuan admin.`);
    if (r.recon) throw new ConflictException(`Kwitansi ${r.receiptNo} sudah direkonsiliasi kasir, tidak bisa dibatalkan.`);
    const by = username.slice(0, 20);
    const [n] = await this.db.update('cancel-receipt', sql`
      UPDATE dbo.vmf_trn_rvcoll_comment
      SET cancel_request = '1', date_request = GETDATE(), date_approve = NULL, date_reject = NULL,
        spv_nik = ${by}, SPV_comments = ${comment}, ADM_NIK = NULL, lastupdate_by = ${by}, lastupdate_timestamp = GETDATE()
      WHERE ldv_no = ${lkhNo} AND contract_no = ${contractNo} AND ISNULL(cancel_request, '') = ''
        AND NOT EXISTS (SELECT 1 FROM dbo.vmf_trn_reconcile x WHERE x.Lkh_no = ${lkhNo} AND x.Agreement_No = ${contractNo})`);
    if (!n) throw new ConflictException(`Kwitansi ${r.receiptNo} tidak bisa diajukan batal (statusnya baru saja berubah).`);
    this.logger.log(`Batal kwitansi ${r.receiptNo} (${lkhNo} / ${contractNo}) diajukan oleh ${username}`);
    return { status: 'REQUESTED' as const };
  }

  async decide(lkhNo: string, contractNo: string, approve: boolean, comment: string, username: string) {
    assertLegacyWrite('cancel-receipt');
    const r = await this.receipt(lkhNo, contractNo);
    if (r.req !== '1') throw new ConflictException(`Kwitansi ${r.receiptNo} tidak sedang diajukan batal.`);
    if (!approve && !comment) throw new BadRequestException('Alasan penolakan wajib diisi.');
    const by = username.slice(0, 20);
    const [n] = await this.db.update('cancel-receipt', approve
      ? sql`UPDATE dbo.vmf_trn_rvcoll_comment
          SET cancel_request = '2', date_approve = GETDATE(), ADM_NIK = ${by}, cancelled_comments = ${comment.slice(0, 255)},
            lastupdate_by = ${by}, lastupdate_timestamp = GETDATE()
          WHERE ldv_no = ${lkhNo} AND contract_no = ${contractNo} AND cancel_request = '1'`
      : sql`UPDATE dbo.vmf_trn_rvcoll_comment
          SET cancel_request = '', date_reject = GETDATE(), ADM_NIK = ${by}, cancelled_comments = ${comment.slice(0, 255)},
            lastupdate_by = ${by}, lastupdate_timestamp = GETDATE()
          WHERE ldv_no = ${lkhNo} AND contract_no = ${contractNo} AND cancel_request = '1'`);
    if (!n) throw new ConflictException(`Kwitansi ${r.receiptNo}: statusnya baru saja berubah.`);
    this.logger.log(`Batal kwitansi ${r.receiptNo} (${lkhNo} / ${contractNo}) ${approve ? 'disetujui' : 'ditolak'} oleh ${username}`);
    return { status: approve ? 'APPROVED' as const : 'REJECTED' as const };
  }
}
