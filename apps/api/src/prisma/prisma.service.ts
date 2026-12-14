import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '../generated/prisma/client.js';
import { createAdapter } from './adapter.js';

/** PrismaClient untuk SQL Server; dipakai service lain lewat `this.prisma.<model>`. */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    super({ adapter: createAdapter() });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
