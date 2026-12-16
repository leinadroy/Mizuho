"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MessageSquareText } from "lucide-react";
import { toast } from "sonner";
import type { LkhComment, LkhSpLetter } from "@mizuho/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { fmtDate } from "@/lib/format";
import type { WriteMode } from "@/lib/write-mode";
import { loadLkhComment, saveLkhComment } from "./comment-actions";

/**
 * Kronologi kunjungan + Komentar Supervisor satu kontrak (LKHDetailPopup lama). Selalu bisa dilihat; bisa diubah bila
 * fitur `lkh-comment` aktif, role punya hak ubah Approve LKH, dan LKH belum di-approve.
 */
export function LkhCommentDialog({ lkhNo, contractNo, mode, label }: { lkhNo: string; contractNo: string; mode: WriteMode; label: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<LkhComment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [sp, setSp] = useState("");
  const [spk, setSpk] = useState("");
  const [loading, startLoad] = useTransition();
  const [saving, startSave] = useTransition();
  const router = useRouter();

  const load = () => startLoad(async () => {
    setData(null); setError(null);
    const res = await loadLkhComment(lkhNo, contractNo);
    if (!res.ok) return void setError(res.error);
    const d = res.data!;
    setData(d); setComment(d.spvComment ?? ""); setSp(d.sp?.remarks ?? ""); setSpk(d.spk?.remarks ?? "");
  });

  const editable = mode === "on" && !!data && !data.approved && data.hasRow;
  const len = comment.trim().length;
  const problems = data ? [
    len === 0 ? "Komentar Supervisor wajib diisi." : len < data.minChar ? `Komentar Supervisor minimal ${data.minChar} karakter.` : null,
    data.visited && !data.notes?.trim() ? "Kronologi dari kolektor kosong; aplikasi lama juga menolak simpan." : null,
    data.sp && !sp.trim() ? "Remarks SP wajib diisi." : null,
    data.spk && !spk.trim() ? "Remarks SPK wajib diisi." : null,
  ].filter(Boolean) as string[] : [];

  const save = () => startSave(async () => {
    const res = await saveLkhComment(lkhNo, contractNo, {
      spvComment: comment.trim(), ...(data?.sp ? { spRemarks: sp.trim() } : {}), ...(data?.spk ? { spkRemarks: spk.trim() } : {}),
    });
    if (!res.ok) return void toast.error(res.error);
    toast.success(`Komentar ${contractNo} disimpan.`);
    setOpen(false);
    router.refresh();
  });

  const note = !data ? null
    : data.approved ? "LKH sudah di-approve; komentar tidak bisa diubah."
      : !data.hasRow ? "Kontrak ini belum punya data kunjungan/kwitansi; komentar belum bisa diisi dari Mizuho."
        : mode === "off" ? "Simpan komentar belum diaktifkan (fitur lkh-comment). Untuk sementara isi di aplikasi lama."
          : mode === "no-access" ? "Role Anda hanya boleh melihat Approve LKH." : null;

  const info: [string, React.ReactNode][] = data ? [
    ["Bertemu dengan", data.whoMet], ["Alasan", data.delqCode], ["Klasifikasi", data.classCode],
    ["Tindakan selanjutnya", data.actionPlan], ["Tgl janji bayar", fmtDate(data.promiseDate)],
    ["Tgl kunjungan ulang", fmtDate(data.revisitDate)], ["No. HP baru", data.newPhone],
  ] : [];

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) load(); }}>
      <DialogTrigger render={<Button size="sm" variant="outline" />}>{label}</DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><MessageSquareText className="size-5 text-primary" /> Kronologi {contractNo}</DialogTitle>
          <DialogDescription>{data?.custName ?? ""} · LKH {lkhNo}</DialogDescription>
        </DialogHeader>
        {loading && <p className="text-sm text-muted-foreground">Memuat…</p>}
        {error && <p className="text-sm text-destructive">{error}</p>}
        {data && (
          <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm md:grid-cols-3">
              {info.map(([k, v]) => (
                <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd>{v || "—"}</dd></div>
              ))}
            </dl>
            <div>
              <p className="text-xs text-muted-foreground">Kronologi (dari kolektor)</p>
              <p className="mt-1 whitespace-pre-wrap rounded-md border bg-muted/30 p-2 text-sm">{data.notes?.trim() || "—"}</p>
            </div>
            <Field>
              <FieldLabel htmlFor="spv-comment">Komentar Supervisor</FieldLabel>
              <Textarea id="spv-comment" rows={4} maxLength={2000} readOnly={!editable} value={comment}
                aria-invalid={editable && len < data.minChar} onChange={(e) => setComment(e.target.value)} />
              <FieldDescription>
                {len} / minimal {data.minChar} karakter: rekomendasi untuk field dengan detail. Wajib untuk Approve LKH.
              </FieldDescription>
            </Field>
            {data.sp && <SpField id="sp-remarks" title="Surat Peringatan" letter={data.sp} value={sp} onChange={setSp} editable={editable} />}
            {data.spk && <SpField id="spk-remarks" title="SP Konfirmasi" letter={data.spk} value={spk} onChange={setSpk} editable={editable} />}
            {note && <p className="rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">{note}</p>}
            {editable && problems.length > 0 && (
              <ul className="list-disc pl-5 text-xs text-destructive">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>{editable ? "Batal" : "Tutup"}</Button>
          {editable && <Button onClick={save} disabled={saving || problems.length > 0}>{saving ? "Menyimpan…" : "Simpan"}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SpField({ id, title, letter, value, onChange, editable }: {
  id: string; title: string; letter: LkhSpLetter; value: string; onChange: (v: string) => void; editable: boolean;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{title} · Remarks</FieldLabel>
      <FieldDescription>No. surat {letter.letterNo}{letter.cldNo ? ` · kirim ${letter.cldNo}` : ""}{letter.sentDate ? ` · ${fmtDate(letter.sentDate)}` : ""}</FieldDescription>
      <Textarea id={id} rows={2} maxLength={255} readOnly={!editable} value={value} aria-invalid={editable && !value.trim()} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}
