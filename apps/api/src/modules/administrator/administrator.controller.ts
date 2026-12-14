import { Controller, ForbiddenException, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ADMINISTRATOR_KEYS, canView } from '@mizuho/shared';
import { CurrentUser, Menu } from '../../common/decorators.js';
import type { AuthUser } from '../auth/auth.types.js';
import { SupervisorQueryDto } from '../supervisor/supervisor.dto.js';
import { AdministratorService } from './administrator.service.js';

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

  @Get('cancel-requests')
  @Menu('cancel-approve')
  cancelRequests(@Query() q: SupervisorQueryDto) {
    return this.service.cancelRequests(q);
  }
}
