import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Menu } from '../../common/decorators.js';
import type { AuthUser } from '../auth/auth.types.js';
import { ReconcileDto } from './cashier.dto.js';
import { SupervisorQueryDto } from '../supervisor/supervisor.dto.js';
import { CashierService } from './cashier.service.js';

/** Modul Cashier dari database aplikasi lama; rekon baru lewat fitur tulis `reconcile`. */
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

  @Get('write-status')
  @Menu('cashier-reconcile')
  writeStatus() {
    return this.service.writeStatus();
  }

  /** Rekon satu kwitansi (hak ubah menu Reconcile, fitur `reconcile`). */
  @Post('reconcile')
  @HttpCode(200)
  @Menu('cashier-reconcile')
  reconcileOne(@Body() body: ReconcileDto, @CurrentUser() user: AuthUser) {
    return this.service.reconcileOne(body.lkhNo, body.contractNo, body.amount, body.note.trim(), user.username);
  }
}
