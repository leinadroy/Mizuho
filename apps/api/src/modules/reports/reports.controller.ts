import { Controller, ForbiddenException, Get, Param, Query, Res, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { canView } from '@mizuho/shared';
import { CurrentUser } from '../../common/decorators.js';
import type { AuthUser } from '../auth/auth.types.js';
import { SupervisorQueryDto } from '../supervisor/supervisor.dto.js';
import { ReportsService } from './reports.service.js';

/**
 * Modul Report (baca saja) dari database aplikasi lama. Hak akses dicek per laporan memakai key menunya
 * (tidak lewat @Menu karena satu endpoint melayani semua laporan).
 */
@ApiTags('reports')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  private allow(user: AuthUser, slug: string) {
    if (!canView(user.access, this.service.def(slug).key)) {
      throw new ForbiddenException('Role Anda tidak memiliki akses ke laporan ini.');
    }
  }

  @Get(':slug')
  list(@CurrentUser() user: AuthUser, @Param('slug') slug: string, @Query() q: SupervisorQueryDto) {
    this.allow(user, slug);
    return this.service.list(slug, q);
  }

  /** File Excel (.xlsx) berisi semua baris sesuai filter. */
  @Get(':slug/export')
  async export(
    @CurrentUser() user: AuthUser, @Param('slug') slug: string, @Query() q: SupervisorQueryDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.allow(user, slug);
    const file = await this.service.excel(slug, q);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${file.filename}"`,
      'X-Report-Truncated': file.truncated ? '1' : '0',
    });
    return new StreamableFile(file.buffer);
  }
}
