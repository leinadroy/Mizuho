import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { SerializeInterceptor } from './common/serialize.interceptor.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { TestItemsModule } from './modules/test-items/test-items.module.js';

@Module({
  // Module fitur ditambahkan di sini: src/modules/<fitur>/<fitur>.module.ts
  imports: [PrismaModule, TestItemsModule],
  controllers: [AppController],
  providers: [{ provide: APP_INTERCEPTOR, useClass: SerializeInterceptor }],
})
export class AppModule {}
