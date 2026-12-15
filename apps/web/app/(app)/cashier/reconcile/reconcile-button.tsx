"use client";

import { useState } from "react";
import { Scale } from "lucide-react";
import type { ReconcileRow } from "@mizuho/shared";
import { LegacyWriteDialog } from "@/components/legacy-write-dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { fmtMoney } from "@/lib/format";
import type { WriteMode } from "@/lib/write-mode";
import { reconcileReceipt } from "./actions";

/** Rekon satu kwitansi: uang yang diterima kasir + catatan; masuk ke sesi kasir OPEN cabang LKH. */
export function ReconcileButton({ r, mode }: { r: ReconcileRow; mode: WriteMode }) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const value = Number(amount.replace(/\./g, "").replace(",", "."));
  const valid = amount.trim() !== "" && Number.isFinite(value) && value >= 0;
  const diff = valid ? value - r.receivedAmt : 0;
  return (
    <LegacyWriteDialog
      mode={mode} menu="Reconcile" variant="default" trigger={<><Scale /> Rekon</>}
      title={`Rekon kwitansi ${r.receiptNo ?? r.contractNo}`}
      description={`${r.custName ?? r.contractNo} · ${r.contractNo} · LKH ${r.lkhNo} · ${r.collName ?? ""}`}
      warning="Disimpan ke sesi kasir OPEN cabang ini di sistem inti dan dikirim sebagai pembayaran setelah LKH di-approve. Tidak bisa diubah dari aplikasi ini."
      submitLabel="Simpan rekon" canSubmit={valid}
      onOpen={() => { setAmount(String(r.receivedAmt)); setNote(""); }}
      onSubmit={() => reconcileReceipt(r.lkhNo, r.contractNo, value, note.trim())} success={`Kwitansi ${r.receiptNo ?? r.contractNo} direkon.`}>
      <Field>
        <FieldLabel>Nominal kwitansi</FieldLabel>
        <div className="text-sm font-medium tabular-nums">{fmtMoney(r.receivedAmt)}</div>
      </Field>
      <Field data-invalid={!valid}>
        <FieldLabel htmlFor="recon-amount">Amount (diterima kasir)</FieldLabel>
        <Input id="recon-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        {!valid && <FieldError>Isi angka 0 atau lebih.</FieldError>}
        {valid && diff !== 0 && (
          <FieldDescription className="text-amber-700 dark:text-amber-400">
            Selisih {fmtMoney(diff)}: akan dicatat &quot;selisih dan perlu reversal&quot; saat dikirim ke sistem inti.
          </FieldDescription>
        )}
      </Field>
      <Field>
        <FieldLabel htmlFor="recon-note">Note</FieldLabel>
        <Textarea id="recon-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
    </LegacyWriteDialog>
  );
}
