"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import type { CancelRequestRow } from "@mizuho/shared";
import { LegacyWriteDialog } from "@/components/legacy-write-dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { fmtMoney } from "@/lib/format";
import type { WriteMode } from "@/lib/write-mode";
import { decideCancel } from "./actions";

/** Tombol Setujui / Tolak untuk satu pengajuan batal kwitansi. */
export function DecideCancelButtons({ r, mode }: { r: CancelRequestRow; mode: WriteMode }) {
  const [comment, setComment] = useState("");
  const label = `kwitansi ${r.receiptNo ?? r.contractNo}`;
  const desc = `${r.custName ?? r.contractNo} · ${r.contractNo} · LKH ${r.lkhNo} · ${fmtMoney(r.amount)}${r.comments ? ` · Alasan SPV: ${r.comments}` : ""}`;
  const note = (required: boolean) => (
    <Field>
      <FieldLabel htmlFor="decide-comment">Catatan admin{required ? "" : " (opsional)"}</FieldLabel>
      <Textarea id="decide-comment" rows={3} maxLength={255} value={comment} onChange={(e) => setComment(e.target.value)} />
      {required && <FieldDescription>Wajib diisi saat menolak.</FieldDescription>}
    </Field>
  );
  return (
    <div className="flex flex-wrap gap-1">
      <LegacyWriteDialog
        mode={mode} menu="Cancel Approve" trigger={<><Check /> Setujui</>} title={`Setujui batal ${label}?`} description={desc}
        warning="Kwitansi menjadi batal dan pembayarannya tidak dihitung lagi ke sistem inti. Tidak bisa dikembalikan dari aplikasi ini."
        submitLabel="Ya, batalkan kwitansi" destructive onOpen={() => setComment("")}
        onSubmit={() => decideCancel(r.lkhNo, r.contractNo, true, comment.trim())} success={`Batal ${label} disetujui.`}>
        {note(false)}
      </LegacyWriteDialog>
      <LegacyWriteDialog
        mode={mode} menu="Cancel Approve" trigger={<><X /> Tolak</>} title={`Tolak pengajuan batal ${label}?`} description={desc}
        submitLabel="Tolak pengajuan" canSubmit={!!comment.trim()} onOpen={() => setComment("")}
        onSubmit={() => decideCancel(r.lkhNo, r.contractNo, false, comment.trim())} success={`Pengajuan batal ${label} ditolak.`}>
        {note(true)}
      </LegacyWriteDialog>
    </div>
  );
}
