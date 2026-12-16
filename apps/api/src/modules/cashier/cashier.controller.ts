import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Menu } from '../../common/decorators.js';
import type { AuthUser } from '../auth/auth.types.js';
import { ReconcileLkhDto } from './cashier.dto.js';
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

  /** Kwitansi satu LKH untuk rekon + sesi kasir user yang OPEN hari ini. */
  @Get('reconcile/lkh/:lkhNo')
  @Menu('cashier-reconcile')
  reconcileLkh(@Param('lkhNo') lkhNo: string, @CurrentUser() user: AuthUser) {
    return this.service.reconcileLkh(lkhNo, user.username);
  }

  /** Data Tanda Terima satu LKH yang sudah direkon (baca saja). */
  @Get('reconcile/lkh/:lkhNo/receipt')
  @Menu('cashier-reconcile')
  receiptPrint(@Param('lkhNo') lkhNo: string, @CurrentUser() user: AuthUser) {
    return this.service.receiptPrint(lkhNo, user.username);
  }

  /** Tukar Cash/Bank satu kwitansi (hak ubah Reconcile, fitur `reconcile`). */
  @Post('reconcile/lkh/:lkhNo/contracts/:contractNo/cash-bank')
  @HttpCode(200)
  @Menu('cashier-reconcile')
  toggleCashBank(@Param('lkhNo') lkhNo: string, @Param('contractNo') contractNo: string, @CurrentUser() user: AuthUser) {
    return this.service.toggleCashBank(lkhNo, contractNo, user.username);
  }

  /** Rekon satu LKH sekaligus (hak ubah menu Reconcile, fitur `reconcile`). */
  @Post('reconcile')
  @HttpCode(200)
  @Menu('cashier-reconcile')
  reconcileLkhSave(@Body() body: ReconcileLkhDto, @CurrentUser() user: AuthUser) {
    return this.service.reconcileLkhSave(body.lkhNo, body.items, user.username);
  }
}
