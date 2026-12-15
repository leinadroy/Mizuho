import { Module } from '@nestjs/common';
import { AdministratorController } from './administrator.controller.js';
import { AdministratorService } from './administrator.service.js';
import { LegacyUsersService } from './legacy-users.service.js';
import { SupervisorModule } from '../supervisor/supervisor.module.js';

@Module({
  imports: [SupervisorModule],
  controllers: [AdministratorController],
  providers: [AdministratorService, LegacyUsersService],
})
export class AdministratorModule {}
