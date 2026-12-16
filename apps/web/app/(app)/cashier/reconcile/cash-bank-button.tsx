"use client";

import { ArrowLeftRight } from "lucide-react";
import type { ReconcileRow } from "@mizuho/shared";
import { ConfirmWriteButton } from "@/components/confirm-write-button";
import type { WriteMode } from "@/lib/write-mode";
import { toggleCashBank } from "./actions";

/** Tukar Cash ↔ Bank satu kwitansi (ToggleCB di Cashier Reconcile lama). */
export function CashBankButton({ r, mode }: { r: ReconcileRow; mode: WriteMode }) {
  const to = r.cashBank === "BANK" ? "Cash" : "Bank";
  return (
    <ConfirmWriteButton mode={mode} menu="Reconcile" lockedWhere="LEGACY_WRITE_ENABLED di server (fitur reconcile)" variant="outline"
      trigger={<><ArrowLeftRight /> {r.cashBank === "BANK" ? "Bank" : "Cash"}</>} title={`Ubah kwitansi ${r.receiptNo ?? r.contractNo} menjadi ${to}?`}
      text={`Cara setor kwitansi ini dicatat sebagai ${to} (cash_bank). Bisa ditukar lagi selama LKH belum di-approve.`}
      confirmLabel={`Ya, jadikan ${to}`} onConfirm={() => toggleCashBank(r.lkhNo, r.contractNo)} success={`Kwitansi dicatat sebagai ${to}.`} />
  );
}
