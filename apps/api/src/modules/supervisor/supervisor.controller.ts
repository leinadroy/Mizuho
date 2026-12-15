import { Controller, ForbiddenException, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { canView, CASHIER_KEYS, DASHBOARD_KEYS, REPORT_KEYS, SUPERVISOR_KEYS } from '@mizuho/shared';
import { CurrentUser, Menu } from '../../common/decorators.js';
import { legacyWriteEnabled } from '../../legacy/legacy-db.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import { PositionQueryDto, SupervisorQueryDto } from './supervisor.dto.js';
import { SupervisorService } from './supervisor.service.js';

/**
 * Modul Supervisor (baca saja) dari database aplikasi lama. Tiap endpoint memakai key menu halamannya.
 * Tulis: hanya approve LKH, dan hanya bila LEGACY_WRITE_ENABLED=true; validasi lain masih di aplikasi lama.
 */
@ApiTags('supervisor')
@ApiBearerAuth()
@Controller('supervisor')
export class SupervisorController {
  constructor(private readonly service: SupervisorService) {}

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

  /** Approve satu LKH (perlu hak ubah menu Approve LKH). Ditolak selama LEGACY_WRITE_ENABLED belum `true`. */
  @Post('lkh/:lkhNo/approve')
  @HttpCode(200)
  @Menu('approve-lkh')
  approveLkh(@Param('lkhNo') lkhNo: string, @CurrentUser() user: AuthUser) {
    return this.service.approveLkh(lkhNo, user.username);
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
}
