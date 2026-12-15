import { Module } from '@nestjs/common';
import { SupervisorController } from './supervisor.controller.js';
import { ReceiptCancelService } from './receipt-cancel.service.js';
import { SupervisorService } from './supervisor.service.js';

@Module({
  controllers: [SupervisorController],
  providers: [SupervisorService, ReceiptCancelService],
  exports: [ReceiptCancelService],
})
export class SupervisorModule {}
