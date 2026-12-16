"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import type { CancelRequestRow } from "@mizuho/shared";
import { LegacyWriteDialog } from "@/components/legacy-write-dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { fmtMoney } from "@/lib/format";
import type { WriteMode } from "@/lib/write-mode";
import { approveCancel } from "./actions";

/** Setujui satu pengajuan batal (seperti aplikasi lama: admin tidak menolak; SPV yang menarik pengajuannya). */
export function DecideCancelButtons({ r, mode }: { r: CancelRequestRow; mode: WriteMode }) {
  const [note, setNote] = useState("");
  const label = `kwitansi ${r.receiptNo ?? r.contractNo}`;
  return (
    <LegacyWriteDialog
      mode={mode} menu="Cancel Approve" trigger={<><Check /> Setujui</>} title={`Setujui batal ${label}?`}
      description={`${r.custName ?? r.contractNo} · ${r.contractNo} · LKH ${r.lkhNo} · ${fmtMoney(r.amount)}`}
      warning="Kwitansi menjadi batal dan pembayarannya tidak dihitung lagi ke sistem inti. Tidak bisa dikembalikan dari aplikasi ini."
      submitLabel="Ya, batalkan kwitansi" destructive canSubmit={!!note.trim()} onOpen={() => setNote(r.comments ?? "")}
      onSubmit={() => approveCancel(r.lkhNo, r.contractNo, note.trim())} success={`Batal ${label} disetujui.`}>
      <Field>
        <FieldLabel htmlFor="approve-note">Catatan</FieldLabel>
        <Textarea id="approve-note" rows={3} maxLength={255} value={note} onChange={(e) => setNote(e.target.value)} />
        <FieldDescription>Dari pengajuan SPV; boleh diubah, wajib terisi.</FieldDescription>
      </Field>
    </LegacyWriteDialog>
  );
}
