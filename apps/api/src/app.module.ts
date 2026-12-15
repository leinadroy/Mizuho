import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { SerializeInterceptor } from './common/serialize.interceptor.js';
import { LegacyDbModule } from './legacy/legacy-db.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AdministratorModule } from './modules/administrator/administrator.module.js';
import { CashierModule } from './modules/cashier/cashier.module.js';
import { ReportsModule } from './modules/reports/reports.module.js';
import { DashboardModule } from './modules/dashboard/dashboard.module.js';
import { MobileSetupModule } from './modules/mobile-setup/mobile-setup.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { RolesModule } from './modules/roles/roles.module.js';
import { SupervisorModule } from './modules/supervisor/supervisor.module.js';
import { TestItemsModule } from './modules/test-items/test-items.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { WriteSwitchesModule } from './modules/write-switches/write-switches.module.js';

@Module({
  // Module fitur ditambahkan di sini: src/modules/<fitur>/<fitur>.module.ts
  imports: [PrismaModule, LegacyDbModule, AuthModule, UsersModule, RolesModule, TestItemsModule, DashboardModule, SupervisorModule, CashierModule, ReportsModule, AdministratorModule, MobileSetupModule, WriteSwitchesModule],
  controllers: [AppController],
  providers: [{ provide: APP_INTERCEPTOR, useClass: SerializeInterceptor }],
})
export class AppModule {}
