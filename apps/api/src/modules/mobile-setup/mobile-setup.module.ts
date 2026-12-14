import { Module } from '@nestjs/common';
import { MobileSetupController } from './mobile-setup.controller.js';
import { MobileSetupService } from './mobile-setup.service.js';

@Module({
  controllers: [MobileSetupController],
  providers: [MobileSetupService],
})
export class MobileSetupModule {}
