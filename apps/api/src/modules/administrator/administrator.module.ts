import { Module } from '@nestjs/common';
import { AdministratorController } from './administrator.controller.js';
import { AdministratorService } from './administrator.service.js';
import { LegacyUsersService } from './legacy-users.service.js';

@Module({
  controllers: [AdministratorController],
  providers: [AdministratorService, LegacyUsersService],
})
export class AdministratorModule {}
