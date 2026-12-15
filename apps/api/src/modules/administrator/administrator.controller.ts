import { Body, Controller, ForbiddenException, Get, Param, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ADMINISTRATOR_KEYS, canView } from '@mizuho/shared';
import { CurrentUser, Menu } from '../../common/decorators.js';
import type { AuthUser } from '../auth/auth.types.js';
import { SupervisorQueryDto } from '../supervisor/supervisor.dto.js';
import { AdministratorService } from './administrator.service.js';
import { ArhCollectorsDto, ArhProfileDto } from './administrator.dto.js';

/**
 * Modul Administrator (baca saja) dari database aplikasi lama. Tiap endpoint memakai key menu halamannya.
 */
@ApiTags('administrator')
@ApiBearerAuth()
@Controller('administrator')
export class AdministratorController {
  constructor(private readonly service: AdministratorService) {}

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
  users(@Query() q: SupervisorQueryDto) {
    return this.service.users(q);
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
}
