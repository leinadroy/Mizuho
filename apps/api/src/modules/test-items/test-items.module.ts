import { Module } from '@nestjs/common';
import { TestItemsController } from './test-items.controller.js';
import { TestItemsService } from './test-items.service.js';

@Module({
  controllers: [TestItemsController],
  providers: [TestItemsService],
})
export class TestItemsModule {}
