import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Menu } from '../../common/decorators.js';
import type { AuthUser } from '../auth/auth.types.js';
import { MobileSettingDto } from './mobile-setup.dto.js';
import { MobileSetupService } from './mobile-setup.service.js';

@ApiTags('mobile-setup')
@ApiBearerAuth()
@Controller('mobile-setup')
export class MobileSetupController {
  constructor(private readonly service: MobileSetupService) {}

  /** Semua parameter aplikasi HP; nilai rahasia dikosongkan (`masked: true`). */
  @Get()
  @Menu('mobile-setup')
  list() {
    return this.service.list();
  }

  /** Saklar tulis fitur `mobile-setup` (LEGACY_WRITE_ENABLED). */
  @Get('write-status')
  @Menu('mobile-setup')
  writeStatus() {
    return this.service.writeEnabled();
  }

  /** Ubah nilai satu parameter (bukan key rahasia); perlu hak ubah menu Mobile Setup. */
  @Put(':key')
  @Menu('mobile-setup')
  save(@Param('key') key: string, @Body() body: MobileSettingDto, @CurrentUser() user: AuthUser) {
    return this.service.save(key, body, user.username);
  }
}
