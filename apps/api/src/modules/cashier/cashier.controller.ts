import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Menu } from '../../common/decorators.js';
import { SupervisorQueryDto } from '../supervisor/supervisor.dto.js';
import { CashierService } from './cashier.service.js';

/** Modul Cashier (baca saja) dari database aplikasi lama. */
@ApiTags('cashier')
@ApiBearerAuth()
@Controller('cashier')
export class CashierController {
  constructor(private readonly service: CashierService) {}

  /** Kwitansi kolektor + hasil rekon kasir, dengan ringkasan total untuk filter yang sama. */
  @Get('reconcile')
  @Menu('cashier-reconcile')
  reconcile(@Query() q: SupervisorQueryDto) {
    return this.service.reconcile(q);
  }
}
