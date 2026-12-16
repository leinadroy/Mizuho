"use client";

import { Ban } from "lucide-react";
import { ConfirmWriteButton } from "@/components/confirm-write-button";
import type { ApproveMode } from "../approve-lkh/approve-button";
import { cancelSkt } from "../approve-doc-actions";

/** Cancel SKT (SKTCancelConfirm lama) untuk jaminan berstatus On Progress. */
export function CancelSktButton({ sktNo, collateralNo, mode }: { sktNo: string; collateralNo: string; mode: ApproveMode }) {
  return (
    <ConfirmWriteButton mode={mode} menu="Approve SKT" lockedWhere="Security → Saklar Approve (Approve SKT)" destructive
      trigger={<><Ban /> Cancel SKT</>} title={`Batalkan SKT ${sktNo} / ${collateralNo}?`}
      text="SKT dihentikan (extends 'stop') dan jaminan ditandai Failed ('Cancel SKT from web'), lalu dikirim ke sistem inti. Tidak bisa dibatalkan dari aplikasi ini."
      confirmLabel="Ya, cancel SKT" onConfirm={() => cancelSkt(sktNo, collateralNo)} success={`SKT ${sktNo} dibatalkan.`} />
  );
}
