import type { Metadata } from "next";
import type { ReceiptPrint } from "@mizuho/shared";
import { apiFetch, runAction } from "@/lib/api";
import { fmtLocal, fmtMoney } from "@/lib/format";
import { getAccess } from "@/lib/session";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Tanda Terima" };

/** Tanda Terima setoran kolektor (PrintTandaTerima lama), untuk LKH yang sudah direkon. Cetak lewat browser (PDF). */
export default async function TandaTerimaPage({ params }: PageProps<"/print/tanda-terima/[lkhNo]">) {
  const { view } = await getAccess("cashier-reconcile");
  if (!view) return <p className="p-8 text-sm">Role Anda tidak punya akses ke menu Reconcile.</p>;
  const { lkhNo } = await params;
  const res = await runAction(() => apiFetch<ReceiptPrint>(`/cashier/reconcile/lkh/${encodeURIComponent(decodeURIComponent(lkhNo))}/receipt`));
  if (!res.ok) return <p className="p-8 text-sm text-destructive">{res.error}</p>;
  const d = res.data!;
  const total = d.transferCash + d.transferBank;
  const totalAmbc = d.items.reduce((s, i) => s + i.ambc, 0);
  const totalAc = d.items.reduce((s, i) => s + i.received, 0);
  const totalCorr = d.items.reduce((s, i) => s + (i.corrAmount ?? 0), 0);
  const rows: [string, string][] = [
    ["Tanggal", fmtLocal(d.printedAt)], ["Cabang", d.branchName ?? ""], ["No. LKH", d.lkhNo],
    ["Kolektor", `${d.collName ?? ""} - ${d.collNik ?? ""}`], ["Kasir", `${d.cashierName ?? ""} - ${d.cashierId}`],
  ];
  return (
    <div className="mx-auto w-full max-w-5xl bg-white p-8 text-[13px] text-black print:p-0">
      <div className="mb-4 flex justify-end print:hidden"><PrintButton /></div>
      <h1 className="text-center text-lg font-bold tracking-wide">TANDA TERIMA SETORAN</h1>
      <dl className="mt-4 grid grid-cols-[8rem_1fr] gap-y-1">
        {rows.map(([k, v]) => <div key={k} className="contents"><dt>{k}</dt><dd>: {v}</dd></div>)}
      </dl>
      <p className="mt-4">Telah diterima setoran dari kolektor sebesar Rp. {fmtMoney(total)} dengan perincian sebagai berikut:</p>
      <p className="mt-1">Penerimaan Cash: Rp. {fmtMoney(d.transferCash)} · Penerimaan Bank: Rp. {fmtMoney(d.transferBank)} · Total AMBC: Rp. {fmtMoney(totalAmbc)}</p>
      <table className="mt-3 w-full border-collapse [&_td]:border [&_td]:border-black [&_td]:px-1.5 [&_td]:py-1 [&_th]:border [&_th]:border-black [&_th]:px-1.5 [&_th]:py-1">
        <thead>
          <tr className="text-left">
            <th>No</th><th>No. Kontrak</th><th>No. Kwitansi</th><th>Nama Customer</th><th className="text-right">AC</th>
            <th className="text-right">AMBC</th><th className="text-right">Diterima Kasir</th><th className="text-right">Selisih</th><th>Cash/Bank</th><th>Catatan</th>
          </tr>
        </thead>
        <tbody>
          {d.items.map((i, n) => (
            <tr key={i.contractNo}>
              <td>{n + 1}</td><td>{i.contractNo}</td><td>{i.receiptNo}</td><td>{i.custName}</td>
              <td className="text-right tabular-nums">{fmtMoney(i.received)}</td><td className="text-right tabular-nums">{fmtMoney(i.ambc)}</td>
              <td className="text-right tabular-nums">{fmtMoney(i.corrAmount ?? 0)}</td>
              <td className="text-right tabular-nums">{fmtMoney(i.received - (i.corrAmount ?? 0))}</td>
              <td>{i.cashBank === "BANK" ? "Bank" : "Cash"}</td><td>{i.notes}</td>
            </tr>
          ))}
          <tr className="font-semibold">
            <td colSpan={4}>Total</td><td className="text-right tabular-nums">{fmtMoney(totalAc)}</td><td className="text-right tabular-nums">{fmtMoney(totalAmbc)}</td>
            <td className="text-right tabular-nums">{fmtMoney(totalCorr)}</td><td className="text-right tabular-nums">{fmtMoney(totalAc - totalCorr)}</td><td colSpan={2} />
          </tr>
        </tbody>
      </table>
      <div className="mt-12 grid grid-cols-2 text-center">
        <div>Diserahkan oleh,<div className="mt-16 border-t border-black pt-1 mx-12">{d.collName ?? d.collNik}</div><div>Kolektor</div></div>
        <div>Diterima oleh,<div className="mt-16 border-t border-black pt-1 mx-12">{d.cashierName ?? d.cashierId}</div><div>Kasir</div></div>
      </div>
    </div>
  );
}
