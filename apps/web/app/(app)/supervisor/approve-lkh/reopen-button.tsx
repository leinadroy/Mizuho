"use client";

import { RotateCcw } from "lucide-react";
import { ConfirmWriteButton } from "@/components/confirm-write-button";
import type { ApproveMode } from "./approve-button";
import { reopenBatch } from "./actions";

/** Re Open Batch (aplikasi lama: tombol di Approve LKH): close_batch = 'N' supaya kolektor bisa close batch lagi. */
export function ReopenBatchButton({ lkhNo, mode, size = "sm" }: { lkhNo: string; mode: ApproveMode; size?: "sm" | "default" }) {
  return (
    <ConfirmWriteButton mode={mode} menu="Approve LKH" lockedWhere="Security → Saklar Approve (Approve LKH)" size={size}
      trigger={<><RotateCcw /> Re Open Batch</>} title={`Buka lagi batch LKH ${lkhNo}?`}
      text="Status close batch dibuka (close_batch = 'N'). LKH tidak bisa di-approve sampai kolektor close batch lagi dari HP."
      confirmLabel="Ya, buka lagi" onConfirm={() => reopenBatch(lkhNo)} success={`Batch LKH ${lkhNo} dibuka lagi.`} />
  );
}
