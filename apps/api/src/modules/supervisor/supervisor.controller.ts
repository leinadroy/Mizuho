import { Body, Controller, ForbiddenException, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { canView, CASHIER_KEYS, DASHBOARD_KEYS, REPORT_KEYS, SUPERVISOR_KEYS } from '@mizuho/shared';
import { CurrentUser, Menu } from '../../common/decorators.js';
import { legacyWriteEnabled } from '../../legacy/legacy-db.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import { ApproveCcDto, ApproveSktDto, CancelRequestDto, LkhCommentDto, PositionQueryDto, SupervisorQueryDto } from './supervisor.dto.js';
import { LkhCommentService } from './lkh-comment.service.js';
import { ReceiptCancelService } from './receipt-cancel.service.js';
import { SupervisorService } from './supervisor.service.js';

/**
 * Modul Supervisor (baca saja) dari database aplikasi lama. Tiap endpoint memakai key menu halamannya.
 * Tulis: approve LKH / CC / SKT, masing-masing hanya bila fiturnya ada di LEGACY_WRITE_ENABLED.
 */
@ApiTags('supervisor')
@ApiBearerAuth()
@Controller('supervisor')
export class SupervisorController {
  constructor(
    private readonly service: SupervisorService,
    private readonly cancel: ReceiptCancelService,
    private readonly comment: LkhCommentService,
  ) {}

  /** Apakah simpan komentar Supervisor LKH sudah diaktifkan (fitur `lkh-comment`). */
  @Get('lkh-comment/write-status')
  @Menu('approve-lkh')
  commentWriteStatus() {
    return this.comment.writeStatus();
  }

  /** Re Open Batch satu LKH (hak ubah Approve LKH; saklar Approve LKH). */
  @Post('lkh/:lkhNo/reopen')
  @HttpCode(200)
  @Menu('approve-lkh')
  reopenBatch(@Param('lkhNo') lkhNo: string, @CurrentUser() user: AuthUser) {
    return this.service.reopenBatch(lkhNo, user.username);
  }

  /** Cancel SKT untuk jaminan On Progress (hak ubah Approve SKT; saklar Approve SKT). */
  @Post('skt/cancel')
  @HttpCode(200)
  @Menu('approve-skt')
  cancelSkt(@Body() body: ApproveSktDto, @CurrentUser() user: AuthUser) {
    return this.service.cancelSkt(body.sktNo, body.collateralNo, user.username);
  }

  /** Komentar Supervisor / kronologi / SP satu kontrak LKH. */
  @Get('lkh/:lkhNo/contracts/:contractNo/comment')
  @Menu('approve-lkh')
  lkhComment(@Param('lkhNo') lkhNo: string, @Param('contractNo') contractNo: string) {
    return this.comment.get(lkhNo, contractNo);
  }

  /** Simpan komentar Supervisor (+ remarks SP/SPK), hak ubah menu Approve LKH. */
  @Put('lkh/:lkhNo/contracts/:contractNo/comment')
  @Menu('approve-lkh')
  saveLkhComment(@Param('lkhNo') lkhNo: string, @Param('contractNo') contractNo: string, @Body() body: LkhCommentDto, @CurrentUser() user: AuthUser) {
    return this.comment.save(lkhNo, contractNo, body, user.username);
  }

  /** Pilihan filter (dipakai juga oleh halaman Cashier) cabang & kolektor; untuk user yang boleh melihat minimal satu halaman Supervisor. */
  @Get('options')
  options(@CurrentUser() user: AuthUser) {
    if (![...SUPERVISOR_KEYS, ...CASHIER_KEYS, ...REPORT_KEYS, ...DASHBOARD_KEYS].some((k) => canView(user.access, k))) {
      throw new ForbiddenException('Role Anda tidak memiliki akses ke menu yang memakai data aplikasi lama.');
    }
    return this.service.options();
  }

  /** Apakah tombol yang menulis ke aplikasi lama (approve, dst.) sudah diaktifkan di server. */
  @Get('write-status')
  @Menu('approve-lkh')
  writeStatus() {
    return { enabled: legacyWriteEnabled('approve-lkh') };
  }

  /** Approve satu LKH (perlu hak ubah menu Approve LKH). Ditolak selama saklar Approve LKH terkunci (Security → Saklar Approve). */
  @Post('lkh/:lkhNo/approve')
  @HttpCode(200)
  @Menu('approve-lkh')
  approveLkh(@Param('lkhNo') lkhNo: string, @CurrentUser() user: AuthUser) {
    return this.service.approveLkh(lkhNo, user.username);
  }

  @Get('cc/write-status')
  @Menu('approve-cc')
  ccWriteStatus() {
    return { enabled: legacyWriteEnabled('approve-cc') };
  }

  /** Approve satu CC (cc_no + contract_no); perlu hak ubah menu Approve CC dan fitur `approve-cc`. */
  @Post('cc/approve')
  @HttpCode(200)
  @Menu('approve-cc')
  approveCc(@Body() body: ApproveCcDto, @CurrentUser() user: AuthUser) {
    return this.service.approveCc(body.ccId, body.contractNo, user.username);
  }

  @Get('skt/write-status')
  @Menu('approve-skt')
  sktWriteStatus() {
    return { enabled: legacyWriteEnabled('approve-skt') };
  }

  /** Approve satu jaminan SKT (skt_no + collateral_no); perlu hak ubah menu Approve SKT dan fitur `approve-skt`. */
  @Post('skt/approve')
  @HttpCode(200)
  @Menu('approve-skt')
  approveSkt(@Body() body: ApproveSktDto, @CurrentUser() user: AuthUser) {
    return this.service.approveSkt(body.sktNo, body.collateralNo, user.username);
  }

  @Get('monitoring')
  @Menu('collector-monitoring')
  monitoring(@Query() q: SupervisorQueryDto) {
    return this.service.monitoring(q);
  }

  @Get('lkh')
  @Menu('approve-lkh')
  lkhList(@Query() q: SupervisorQueryDto) {
    return this.service.lkhList(q);
  }

  @Get('lkh/:lkhNo')
  @Menu('approve-lkh')
  lkhDetail(@Param('lkhNo') lkhNo: string) {
    return this.service.lkhDetail(lkhNo);
  }

  @Get('cc')
  @Menu('approve-cc')
  ccList(@Query() q: SupervisorQueryDto) {
    return this.service.ccList(q);
  }

  @Get('skt')
  @Menu('approve-skt')
  sktList(@Query() q: SupervisorQueryDto) {
    return this.service.sktList(q);
  }

  @Get('positions')
  @Menu('collector-position')
  positions(@Query() q: PositionQueryDto) {
    return this.service.positions(q);
  }

  @Get('documents')
  @Menu('documents')
  documents(@Query() q: SupervisorQueryDto) {
    return this.service.documents(q);
  }

  @Get('receipts')
  @Menu('cancel-receipt')
  receipts(@Query() q: SupervisorQueryDto) {
    return this.service.receipts(q);
  }

  @Get('receipts/write-status')
  @Menu('cancel-receipt')
  receiptsWriteStatus() {
    return this.cancel.writeStatus();
  }

  /** Ajukan batal satu kwitansi (perlu hak ubah menu Cancel Kwitansi dan fitur `cancel-receipt`). */
  @Post('receipts/cancel')
  @HttpCode(200)
  @Menu('cancel-receipt')
  requestCancel(@Body() body: CancelRequestDto, @CurrentUser() user: AuthUser) {
    return this.cancel.request(body.lkhNo, body.contractNo, body.comment.trim(), user.username);
  }

  /** Tarik pengajuan batal yang masih menunggu admin (seperti centang "batal" di aplikasi lama). */
  @Post('receipts/cancel/withdraw')
  @HttpCode(200)
  @Menu('cancel-receipt')
  withdrawCancel(@Body() body: CancelRequestDto, @CurrentUser() user: AuthUser) {
    return this.cancel.withdraw(body.lkhNo, body.contractNo, body.comment.trim(), user.username);
  }
}
