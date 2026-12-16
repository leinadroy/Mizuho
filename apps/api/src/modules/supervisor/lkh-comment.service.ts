import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { LkhComment, LkhSpLetter } from '@mizuho/shared';
import { assertLegacyWrite, d, LegacyDbService, legacyWriteEnabled, sql } from '../../legacy/legacy-db.service.js';

/**
 * Komentar Supervisor / kronologi satu kontrak LKH, seperti LKHDetailPopup aplikasi lama (Docs/analisa-xpz-aplikasi-lama.md).
 * Fitur tulis `lkh-comment`. Simpan (bila LKH belum APP), dengan validasi lama:
 * - Komentar Supervisor wajib, minimal WEBMON_SPV_COMMENT_MIN_CHAR (default 40) karakter;
 * - kontrak yang dikunjungi (ada di vmf_in_lkh_detail) harus punya kronologi (notes, diisi kolektor dari HP);
 * - bila ada SP / SPK di vmf_in_sp_detail, remarks-nya wajib.
 * Tulis: vmf_trn_rvcoll_comment.SPV_comments + lastupdate_*; vmf_in_sp_detail.remarks + lastupdate_* (SP dan SPK).
 * Kolom lain (bertemu dengan, alasan, klasifikasi, tindakan) tidak diubah. Kontrak tanpa baris rvcoll tidak bisa
 * diisi dari Mizuho (aplikasi lama membuat baris baru dengan nomor rvcoll; belum dibuat).
 */
@Injectable()
export class LkhCommentService {
  private readonly logger = new Logger('KomentarLKH');

  constructor(private readonly db: LegacyDbService) {}

  writeStatus() {
    return { enabled: legacyWriteEnabled('lkh-comment') };
  }

  private async minChar() {
    const [r] = await this.db.query<{ v: string | null }>(sql`
      SELECT (SELECT TOP 1 value1 FROM dbo.mc_mst_mobile_setup WHERE keyname = 'WEBMON_SPV_COMMENT_MIN_CHAR') AS v`);
    return Number(r?.v?.trim() || 40) || 40;
  }

  async get(lkhNo: string, contractNo: string): Promise<LkhComment> {
    const [h] = await this.db.query<{ appStatus: string | null; custName: string | null }>(sql`
      SELECT TOP 1 ih.App_Status AS appStatus, o.cust_name AS custName
      FROM inoutbnd.vmf_out_lkh_detail o LEFT JOIN inoutbnd.vmf_in_lkh_header ih ON ih.lkh_no = o.lkh_no
      WHERE o.lkh_no = ${lkhNo} AND o.contract_no = ${contractNo}`);
    if (!h) throw new NotFoundException(`Kontrak ${contractNo} tidak ada di LKH ${lkhNo}.`);
    const [k] = await this.db.query<{
      rvcollNo: string | null; notes: string | null; spvComment: string | null; whoMet: string | null; delqCode: string | null;
      classCode: string | null; actionPlan: string | null; promiseDate: string | null; revisitDate: string | null; newPhone: string | null;
    }>(sql`
      SELECT TOP 1 k.rvcoll_no AS rvcollNo, k.notes, k.SPV_comments AS spvComment, k.who_met AS whoMet, k.delq_code AS delqCode,
        k.class_code AS classCode, k.action_plan AS actionPlan, ${d('k.promise_date')} AS promiseDate,
        ${d('k.revisit_date')} AS revisitDate, NULLIF(k.mobphone_1, '') AS newPhone
      FROM dbo.vmf_trn_rvcoll_comment k WHERE k.ldv_no = ${lkhNo} AND k.contract_no = ${contractNo}`);
    const [{ visited }] = await this.db.query<{ visited: number }>(sql`
      SELECT COUNT(*) AS visited FROM inoutbnd.vmf_in_lkh_detail WHERE lkp_no = ${lkhNo} AND contract_no = ${contractNo}`);
    const sps = await this.db.query<LkhSpLetter & { type: string }>(sql`
      SELECT LTRIM(RTRIM(ISNULL(sp_type, ''))) AS type, letter_no AS letterNo, NULLIF(cld_no, '') AS cldNo,
        ${d('lastupdate_timestamp')} AS sentDate, ISNULL(remarks, '') AS remarks
      FROM inoutbnd.vmf_in_sp_detail WHERE lkh_no = ${lkhNo} AND contract_no = ${contractNo}`);
    // Seperti aplikasi lama: baris SPK terakhir = SPK, baris lain terakhir = SP.
    const spk = sps.filter((s) => s.type.toUpperCase() === 'SPK').at(-1) ?? null;
    const sp = sps.filter((s) => s.type.toUpperCase() !== 'SPK').at(-1) ?? null;
    return {
      lkhNo, contractNo, custName: h.custName, approved: h.appStatus === 'APP', visited: visited > 0, hasRow: !!k,
      minChar: await this.minChar(),
      notes: k?.notes ?? null, spvComment: k?.spvComment ?? null, whoMet: k?.whoMet ?? null, delqCode: k?.delqCode ?? null,
      classCode: k?.classCode ?? null, actionPlan: k?.actionPlan ?? null, promiseDate: k?.promiseDate ?? null,
      revisitDate: k?.revisitDate ?? null, newPhone: k?.newPhone ?? null,
      sp, spk,
    };
  }

  async save(lkhNo: string, contractNo: string, body: { spvComment: string; spRemarks?: string; spkRemarks?: string }, username: string) {
    assertLegacyWrite('lkh-comment');
    const by = username.slice(0, 20);
    const c = await this.get(lkhNo, contractNo);
    if (c.approved) throw new ConflictException(`LKH ${lkhNo} sudah di-approve; komentar tidak bisa diubah.`);
    if (!c.hasRow) throw new ConflictException(`Kontrak ${contractNo} belum punya data kunjungan/kwitansi di LKH ini; belum bisa diisi dari Mizuho.`);
    const comment = body.spvComment.trim();
    if (!comment) throw new BadRequestException('Kronologi - Komentar Supervisor tidak boleh kosong!');
    if (comment.length < c.minChar) throw new BadRequestException(`Komentar supervisor harus berisi rekomendasi untuk field dengan detail (minimal ${c.minChar} karakter).`);
    if (c.visited && !c.notes?.trim()) throw new BadRequestException('Kronologi - Remarks (dari kolektor) kosong, jadi tidak bisa disimpan (sama seperti aplikasi lama).');
    const spRemarks = body.spRemarks?.trim() ?? '';
    const spkRemarks = body.spkRemarks?.trim() ?? '';
    if (c.sp && !spRemarks) throw new BadRequestException('SP - Remarks tidak boleh kosong!');
    if (c.spk && !spkRemarks) throw new BadRequestException('SPK - Remarks tidak boleh kosong!');
    const notApp = sql`NOT EXISTS (SELECT 1 FROM inoutbnd.vmf_in_lkh_header h WHERE h.lkh_no = ${lkhNo} AND h.App_Status = 'APP')`;
    const spUpdate = (letterNo: string, remarks: string) => sql`
      UPDATE inoutbnd.vmf_in_sp_detail SET remarks = ${remarks}, lastupdate_by = ${by}, lastupdate_timestamp = GETDATE()
      WHERE lkh_no = ${lkhNo} AND contract_no = ${contractNo} AND letter_no = ${letterNo} AND ${notApp}`;
    const counts = await this.db.update('lkh-comment',
      sql`UPDATE dbo.vmf_trn_rvcoll_comment SET SPV_comments = ${comment}, lastupdate_by = ${by}, lastupdate_timestamp = GETDATE()
        WHERE ldv_no = ${lkhNo} AND contract_no = ${contractNo} AND ${notApp}`,
      ...(c.sp ? [spUpdate(c.sp.letterNo, spRemarks)] : []),
      ...(c.spk ? [spUpdate(c.spk.letterNo, spkRemarks)] : []));
    if (counts[0] !== 1) throw new ConflictException(`LKH ${lkhNo}: statusnya baru saja berubah.`);
    this.logger.log(`Komentar SPV ${lkhNo} / ${contractNo} disimpan oleh ${username}`);
    return { lkhNo, contractNo };
  }
}
