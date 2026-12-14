import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Menu } from '../../common/decorators.js';
import { SupervisorQueryDto } from '../supervisor/supervisor.dto.js';
import { DashboardService } from './dashboard.service.js';

/**
 * Dashboard (baca saja) dari database aplikasi lama. Tanpa dateFrom/dateTo dipakai tanggal LKH terakhir yang ada datanya.
 * Daily/National Monitoring memakai `dateFrom` sebagai tanggalnya.
 */
@ApiTags('dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly service: DashboardService) {}

  @Get('target')
  @Menu('dashboard-target')
  target(@Query() q: SupervisorQueryDto) {
    return this.service.target(q);
  }

  @Get('performance')
  @Menu('dashboard-performance')
  performance(@Query() q: SupervisorQueryDto) {
    return this.service.performance(q);
  }

  @Get('lkh-history')
  @Menu('dashboard-lkh-history')
  lkhHistory(@Query() q: SupervisorQueryDto) {
    return this.service.lkhHistory(q);
  }

  @Get('daily-monitoring')
  @Menu('dashboard-daily-monitoring')
  dailyMonitoring(@Query() q: SupervisorQueryDto) {
    return this.service.dailyMonitoring(q);
  }

  @Get('national')
  @Menu('dashboard-national')
  national(@Query() q: SupervisorQueryDto) {
    return this.service.national(q);
  }
}
