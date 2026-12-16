"use client";

import { useState } from "react";
import { Ban, Undo2 } from "lucide-react";
import type { ReceiptRow } from "@mizuho/shared";
import { LegacyWriteDialog } from "@/components/legacy-write-dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { fmtMoney } from "@/lib/format";
import type { WriteMode } from "@/lib/write-mode";
import { requestCancel, withdrawCancel } from "./actions";

/** Ajukan batal (kwitansi aktif) atau tarik pengajuan (status diajukan), seperti Request Cancel Kwitansi lama. */
export function CancelReceiptButton({ r, mode }: { r: ReceiptRow; mode: WriteMode }) {
  const [note, setNote] = useState("");
  const withdraw = r.status === "REQUESTED";
  const label = r.receiptNo ?? r.contractNo;
  return (
    <LegacyWriteDialog
      mode={mode} menu="Cancel Kwitansi"
      trigger={withdraw ? <><Undo2 /> Tarik Pengajuan</> : <><Ban /> Ajukan Batal</>}
      title={withdraw ? `Tarik pengajuan batal ${label}?` : `Ajukan batal kwitansi ${label}?`}
      description={`${r.custName ?? r.contractNo} · ${r.contractNo} · LKH ${r.lkhNo} · ${fmtMoney(r.amount)}`}
      warning={withdraw ? "Kwitansi kembali aktif dan tidak lagi menunggu persetujuan admin."
        : "Pengajuan dikirim ke admin (Cancel Approve). Bila disetujui, pembayaran ini tidak dihitung lagi ke sistem inti."}
      submitLabel={withdraw ? "Tarik Pengajuan" : "Ajukan Batal"} canSubmit={!!note.trim()}
      onOpen={() => setNote(withdraw ? (r.comments ?? "") : "")}
      onSubmit={() => (withdraw ? withdrawCancel : requestCancel)(r.lkhNo, r.contractNo, note.trim())}
      success={withdraw ? `Pengajuan batal ${label} ditarik.` : `Batal kwitansi ${label} diajukan.`}>
      <Field>
        <FieldLabel htmlFor="cancel-note">Catatan</FieldLabel>
        <Textarea id="cancel-note" rows={3} maxLength={255} value={note} onChange={(e) => setNote(e.target.value)} />
        <FieldDescription>Wajib diisi; dibaca admin saat memutuskan.</FieldDescription>
      </Field>
    </LegacyWriteDialog>
  );
}
