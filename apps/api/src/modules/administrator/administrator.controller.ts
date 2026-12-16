import { Body, Controller, ForbiddenException, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ADMINISTRATOR_KEYS, canView } from '@mizuho/shared';
import { CurrentUser, Menu } from '../../common/decorators.js';
import type { AuthUser } from '../auth/auth.types.js';
import { SupervisorQueryDto } from '../supervisor/supervisor.dto.js';
import { AdministratorService } from './administrator.service.js';
import { ArhCollectorsDto, ArhProfileDto, CancelApproveDto, EmployeeSearchDto, LegacyUserCreateDto, LegacyUserUpdateDto } from './administrator.dto.js';
import { ReceiptCancelService } from '../supervisor/receipt-cancel.service.js';
import { LegacyUsersService } from './legacy-users.service.js';

/**
 * Modul Administrator (baca saja) dari database aplikasi lama. Tiap endpoint memakai key menu halamannya.
 */
@ApiTags('administrator')
@ApiBearerAuth()
@Controller('administrator')
export class AdministratorController {
  constructor(
    private readonly service: AdministratorService,
    private readonly users: LegacyUsersService,
    private readonly cancel: ReceiptCancelService,
  ) {}

  /** Pilihan filter role & cabang; untuk user yang boleh melihat minimal satu halaman Administrator. */
  @Get('options')
  options(@CurrentUser() user: AuthUser) {
    if (!ADMINISTRATOR_KEYS.some((k) => canView(user.access, k))) {
      throw new ForbiddenException('Role Anda tidak memiliki akses ke menu Administrator.');
    }
    return this.service.options();
  }

  @Get('users')
  @Menu('legacy-users')
  userList(@Query() q: SupervisorQueryDto) {
    return this.service.users(q);
  }

  /** Saklar tulis fitur `users` (LEGACY_WRITE_ENABLED). */
  @Get('users-write-status')
  @Menu('legacy-users')
  usersWriteStatus() {
    return this.users.writeStatus();
  }

  /** Karyawan (vmf_mst_employee) yang belum punya user, untuk Tambah User. */
  @Get('employees')
  @Menu('legacy-users')
  employees(@Query() q: EmployeeSearchDto) {
    return this.users.employees(q.search);
  }

  /** Calon atasan (SPV/ARH). */
  @Get('supervisors')
  @Menu('legacy-users')
  supervisors() {
    return this.users.supervisors();
  }

  @Get('users/:userId')
  @Menu('legacy-users')
  userProfile(@Param('userId') userId: string) {
    return this.users.profile(userId);
  }

  /** Tambah user dari master karyawan; password awal = DEFAULT_PASSWORD (disalin di database). */
  @Post('users')
  @Menu('legacy-users')
  createUser(@Body() body: LegacyUserCreateDto, @CurrentUser() user: AuthUser) {
    return this.users.create(body, user.username);
  }

  @Put('users/:userId')
  @Menu('legacy-users')
  updateUser(@Param('userId') userId: string, @Body() body: LegacyUserUpdateDto, @CurrentUser() user: AuthUser) {
    return this.users.update(userId, body, user.username);
  }

  /** Buka blokir salah login (failed_attempt = 0). */
  @Post('users/:userId/reset-failed')
  @Menu('legacy-users')
  resetFailed(@Param('userId') userId: string, @CurrentUser() user: AuthUser) {
    return this.users.resetFailed(userId, user.username);
  }

  @Get('arh')
  @Menu('arh')
  arhList(@Query() q: SupervisorQueryDto) {
    return this.service.arhList(q);
  }

  @Get('arh/:nik')
  @Menu('arh')
  arhDetail(@Param('nik') nik: string) {
    return this.service.arhDetail(nik);
  }

  /** Kolektor (CRC) yang sekarang di bawah ARH ini, untuk Edit Collectors. */
  @Get('arh/:nik/collectors')
  @Menu('arh')
  arhCandidates(@Param('nik') nik: string) {
    return this.service.arhCandidates(nik);
  }

  @Get('arh/:nik/profile')
  @Menu('arh')
  arhProfile(@Param('nik') nik: string) {
    return this.service.arhProfile(nik);
  }

  /** Edit data karyawan ARH (nama, email, cabang, no. HP, jabatan, status); perlu hak ubah menu Area Recovery Head. */
  @Put('arh/:nik/profile')
  @Menu('arh')
  saveArhProfile(@Param('nik') nik: string, @Body() body: ArhProfileDto, @CurrentUser() user: AuthUser) {
    return this.service.saveArhProfile(nik, body, user.username);
  }

  /** Edit Collectors: daftar NIK kolektor yang tetap di bawah ARH ini; sisanya dilepas (perlu hak ubah menu Area Recovery Head). */
  @Put('arh/:nik/collectors')
  @Menu('arh')
  saveArhCollectors(@Param('nik') nik: string, @Body() body: ArhCollectorsDto, @CurrentUser() user: AuthUser) {
    return this.service.saveArhCollectors(nik, body.collectorNiks, user.username);
  }

  @Get('cancel-requests')
  @Menu('cancel-approve')
  cancelRequests(@Query() q: SupervisorQueryDto) {
    return this.service.cancelRequests(q);
  }

  @Get('cancel-write-status')
  @Menu('cancel-approve')
  cancelWriteStatus() {
    return this.cancel.writeStatus();
  }

  /** Setujui pengajuan batal kwitansi (hak ubah menu Cancel Approve, fitur `cancel-receipt`). Tidak ada tolak: SPV menarik sendiri. */
  @Post('cancel-requests/approve')
  @HttpCode(200)
  @Menu('cancel-approve')
  approveCancel(@Body() body: CancelApproveDto, @CurrentUser() user: AuthUser) {
    return this.cancel.approve(body.lkhNo, body.contractNo, body.comment, user.username);
  }
}
