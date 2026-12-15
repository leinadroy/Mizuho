"use client";

import { useState } from "react";
import { Ban } from "lucide-react";
import type { ReceiptRow } from "@mizuho/shared";
import { LegacyWriteDialog } from "@/components/legacy-write-dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { fmtMoney } from "@/lib/format";
import type { WriteMode } from "@/lib/write-mode";
import { requestCancel } from "./actions";

/** Ajukan batal satu kwitansi (SPV); admin menyetujui di Cancel Approve. */
export function CancelReceiptButton({ r, mode }: { r: ReceiptRow; mode: WriteMode }) {
  const [comment, setComment] = useState("");
  return (
    <LegacyWriteDialog
      mode={mode} menu="Cancel Kwitansi" trigger={<><Ban /> Ajukan Batal</>}
      title={`Ajukan batal kwitansi ${r.receiptNo}?`}
      description={`${r.custName ?? r.contractNo} · ${r.contractNo} · LKH ${r.lkhNo} · ${fmtMoney(r.amount)}`}
      warning="Pengajuan dikirim ke admin (Cancel Approve). Bila disetujui, pembayaran ini tidak dihitung lagi ke sistem inti."
      submitLabel="Ajukan Batal" canSubmit={!!comment.trim()} onOpen={() => setComment("")}
      onSubmit={() => requestCancel(r.lkhNo, r.contractNo, comment.trim())} success={`Batal kwitansi ${r.receiptNo} diajukan.`}>
      <Field>
        <FieldLabel htmlFor="cancel-comment">Alasan batal</FieldLabel>
        <Textarea id="cancel-comment" rows={3} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} />
        <FieldDescription>Wajib diisi; dibaca admin saat memutuskan.</FieldDescription>
      </Field>
    </LegacyWriteDialog>
  );
}
