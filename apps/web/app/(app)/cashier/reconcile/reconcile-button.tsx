"use client";

import { useState, useTransition } from "react";
import { Scale } from "lucide-react";
import type { ReconcileLkh, ReconcileRow } from "@mizuho/shared";
import { LegacyWriteDialog } from "@/components/legacy-write-dialog";
import { Input } from "@/components/ui/input";
import { fmtMoney } from "@/lib/format";
import type { WriteMode } from "@/lib/write-mode";
import { loadReconcileLkh, reconcileLkh } from "./actions";

type Line = { amount: string; note: string };
const num = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));

/**
 * Rekon satu LKH sekaligus, seperti Cashier Reconcile lama: per kwitansi jumlah dari kasir (awal = nominal kwitansi)
 * dan catatan (wajib bila beda). Disimpan ke sesi kasir Anda yang OPEN hari ini; LKH lalu ditandai Flag_Recon = 1.
 */
export function ReconcileButton({ r, mode }: { r: ReconcileRow; mode: WriteMode }) {
  const [data, setData] = useState<ReconcileLkh | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lines, setLines] = useState<Record<string, Line>>({});
  const [loading, start] = useTransition();

  const open = () => start(async () => {
    setData(null); setError(null);
    const res = await loadReconcileLkh(r.lkhNo);
    if (!res.ok) return void setError(res.error);
    const d = res.data!;
    setData(d);
    setLines(Object.fromEntries(d.items.map((i) => [i.contractNo, { amount: String(i.corrAmount ?? i.received), note: i.notes ?? "" }])));
  });

  const rows = data?.items.map((i) => {
    const l = lines[i.contractNo] ?? { amount: "", note: "" };
    const v = num(l.amount);
    const valid = l.amount.trim() !== "" && Number.isFinite(v) && v >= 0;
    const differs = valid && Math.round(v) !== Math.round(i.received);
    return { i, l, v, valid, differs, ok: valid && (!differs || !!l.note.trim()) };
  }) ?? [];
  const ready = !!data && !data.reconciled && !!data.cashierNo && rows.length > 0 && rows.every((x) => x.ok);
  const set = (c: string, p: Partial<Line>) => setLines((s) => ({ ...s, [c]: { ...s[c], ...p } }));

  return (
    <LegacyWriteDialog
      mode={mode} menu="Reconcile" variant="default" wide trigger={<><Scale /> Rekon LKH</>}
      title={`Rekon LKH ${r.lkhNo}`}
      description={data ? `${data.collName ?? data.collNik ?? ""} · ${data.branchName ?? ""} · kasir ${data.cashierNo ?? "belum dibuka"}` : "Memuat…"}
      warning="Semua kwitansi LKH ini direkon sekaligus ke sesi kasir Anda dan dikirim sebagai pembayaran setelah LKH di-approve. Jumlah yang beda dicatat 'selisih dan perlu reversal'. Tidak bisa diubah dari aplikasi ini."
      submitLabel="Simpan rekon" canSubmit={ready} onOpen={open}
      onSubmit={() => reconcileLkh(r.lkhNo, rows.map((x) => ({ contractNo: x.i.contractNo, corrAmount: x.v, note: x.l.note.trim() })))}
      success={`LKH ${r.lkhNo} direkon.`}>
      {loading && <p className="text-sm text-muted-foreground">Memuat kwitansi…</p>}
      {error && <p className="text-sm text-destructive">{error}</p>}
      {data?.reconciled && <p className="text-sm text-muted-foreground">LKH ini sudah direkonsiliasi.</p>}
      {data && !data.reconciled && !data.cashierNo && (
        <p className="text-sm text-destructive">Kasir Anda belum dibuka hari ini di sistem inti. Buka kasir dulu, lalu coba lagi.</p>
      )}
      {data && !data.reconciled && rows.length > 0 && (
        <div className="max-h-[50vh] overflow-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
              <tr><th className="px-2 py-1.5">Kwitansi / Customer</th><th className="px-2 py-1.5 text-right">Nominal</th><th className="px-2 py-1.5">Diterima kasir</th><th className="px-2 py-1.5">Catatan</th></tr>
            </thead>
            <tbody>
              {rows.map(({ i, l, valid, differs, ok }) => (
                <tr key={i.contractNo} className="border-t align-top">
                  <td className="px-2 py-1.5"><div className="font-medium">{i.receiptNo ?? "-"}</div><div className="text-xs text-muted-foreground">{i.custName ?? i.contractNo} · {i.cashBank ?? "-"}</div></td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{fmtMoney(i.received)}</td>
                  <td className="px-2 py-1.5"><Input className="h-8 w-32" inputMode="decimal" aria-invalid={!valid} value={l.amount} onChange={(e) => set(i.contractNo, { amount: e.target.value })} /></td>
                  <td className="px-2 py-1.5"><Input className="h-8 min-w-40" maxLength={255} aria-invalid={!ok} placeholder={differs ? "Wajib (jumlah beda)" : "Opsional"} value={l.note} onChange={(e) => set(i.contractNo, { note: e.target.value })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && !data.reconciled && rows.length === 0 && <p className="text-sm text-muted-foreground">Tidak ada kwitansi untuk direkon.</p>}
    </LegacyWriteDialog>
  );
}
