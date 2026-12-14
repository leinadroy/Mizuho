import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Menu } from '../../common/decorators.js';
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
}
