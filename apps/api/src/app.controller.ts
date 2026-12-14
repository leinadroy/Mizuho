import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { HealthResponse } from '@mizuho/shared';
import { Public } from './common/decorators.js';
import { PrismaService } from './prisma/prisma.service.js';

@ApiTags('health')
@Controller('health')
export class AppController {
  constructor(private readonly prisma: PrismaService) {}

  /** Cek API dan koneksi SQL Server. */
  @Public()
  @Get()
  async health(): Promise<HealthResponse> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', database: 'ok' };
    } catch (e) {
      return { status: 'ok', database: 'error', message: String((e as Error).message ?? e).split('\n').filter(Boolean).pop() };
    }
  }
}
