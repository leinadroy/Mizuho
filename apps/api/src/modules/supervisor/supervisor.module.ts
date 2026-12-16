import { Module } from '@nestjs/common';
import { SupervisorController } from './supervisor.controller.js';
import { LkhCommentService } from './lkh-comment.service.js';
import { ReceiptCancelService } from './receipt-cancel.service.js';
import { SupervisorService } from './supervisor.service.js';

@Module({
  controllers: [SupervisorController],
  providers: [SupervisorService, ReceiptCancelService, LkhCommentService],
  exports: [ReceiptCancelService],
})
export class SupervisorModule {}
