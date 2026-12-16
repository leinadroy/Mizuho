import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { LkhDetail } from "@mizuho/shared";
import { Forbidden, PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiFetch, runAction } from "@/lib/api";
import { fmtDate, fmtLocal, fmtMoney } from "@/lib/format";
import { getAccess } from "@/lib/session";
import { writeMode } from "@/lib/write-mode";
import { LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { ApproveLkhButton } from "../approve-button";
import { approveMode } from "../approve-mode";
import { ReopenBatchButton } from "../reopen-button";
import { LkhCommentDialog } from "../comment-dialog";
import { dataStatusLabel, LkhStatusBadge } from "../lkh-status";

export const metadata: Metadata = { title: "Detail LKH" };

/** Isi satu LKH: kontrak, hasil kunjungan, janji bayar, dan pembayaran yang diterima. */
export default async function LkhDetailPage({ params }: PageProps<"/supervisor/approve-lkh/[lkhNo]">) {
  const { view, edit } = await getAccess("approve-lkh");
  if (!view) return <><PageHeader title="Detail LKH" /><Forbidden /></>;
  const { lkhNo } = await params;
  const [res, mode, commentMode] = await Promise.all([
    runAction(() => apiFetch<LkhDetail>(`/supervisor/lkh/${encodeURIComponent(decodeURIComponent(lkhNo))}`)),
    approveMode(edit),
    writeMode("/supervisor/lkh-comment/write-status", edit),
  ]);
  const back = <Link href="/supervisor/approve-lkh" className={buttonVariants({ variant: "outline" })}><ArrowLeft /> Kembali</Link>;
  if (!res.ok) return <><PageHeader title="Detail LKH" actions={back} /><LoadError message={res.error} /></>;

  const { header: h, contracts, spvMinChar: MIN } = res.data!;
  const info: [string, React.ReactNode][] = [
    ["Tgl LKH", fmtDate(h.lkhDate)],
    ["Cabang", h.branchName],
    ["Kolektor", `${h.collName ?? ""} (${h.collNik ?? ""})`],
    ["Status", <LkhStatusBadge key="s" status={h.status} />],
    ["Close Batch", fmtLocal(h.closeBatchDate) || "—"],
    ["Kirim ke Inti", dataStatusLabel(h.dataStatus) || "—"],
    ["Total Kontrak Terkunjungi", h.visited],
    ["Total Kontrak Tidak Terkunjungi", Math.max(0, h.totalContracts - h.visited)],
  ];

  return (
    <div className="space-y-4">
      <PageHeader title={`LKH ${h.lkhNo}`} description="Detail penugasan dan hasil kunjungan."
        actions={<div className="flex gap-2">{back}{h.status === "NEED_APPROVAL" && <><ReopenBatchButton lkhNo={h.lkhNo} mode={mode} size="default" /><ApproveLkhButton lkhNo={h.lkhNo} mode={mode} /></>}</div>} />
      {mode !== "on" && <ReadOnlyNote />}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-lg border p-4 text-sm md:grid-cols-4">
        {info.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>No</TableHead>
              <TableHead>No. Kontrak</TableHead>
              <TableHead>Nama Customer</TableHead>
              <TableHead>Parameter</TableHead>
              <TableHead>Tgl Janji Bayar</TableHead>
              <TableHead className="text-right">AMBC</TableHead>
              <TableHead>Due Date</TableHead>
              <TableHead className="text-right">Diterima</TableHead>
              <TableHead>No. Kwitansi</TableHead>
              <TableHead>Komentar SPV</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {contracts.length ? contracts.map((c, i) => (
              <TableRow key={c.contractNo} className={c.visited ? undefined : "text-muted-foreground"}>
                <TableCell>{i + 1}</TableCell>
                <TableCell className="font-medium">{c.contractNo}</TableCell>
                <TableCell>{c.custName}</TableCell>
                <TableCell>
                  {c.parameter
                    ? <StatusBadge tone={c.parameter === "COL" ? "green" : "blue"}>{c.parameter}{c.parameterDesc ? ` · ${c.parameterDesc}` : ""}</StatusBadge>
                    : <StatusBadge>Belum dikunjungi</StatusBadge>}
                </TableCell>
                <TableCell className="whitespace-nowrap">{fmtDate(c.promiseDate)}</TableCell>
                <TableCell className="text-right tabular-nums">{fmtMoney(c.ambc)}</TableCell>
                <TableCell className="whitespace-nowrap">{fmtDate(c.dueDate)}</TableCell>
                <TableCell className="text-right tabular-nums">{c.paid === null ? "" : fmtMoney(c.paid)}</TableCell>
                <TableCell>{c.receiptNo}</TableCell>
                <TableCell>
                  {c.spvCommentLen === null ? <span className="text-xs text-muted-foreground">—</span> : (
                    <LkhCommentDialog lkhNo={h.lkhNo} contractNo={c.contractNo} mode={commentMode}
                      label={<StatusBadge tone={c.spvCommentLen >= MIN ? "green" : "amber"}>{c.spvCommentLen >= MIN ? "Lengkap" : c.spvCommentLen ? `${c.spvCommentLen} kar.` : "Kosong"}</StatusBadge>} />
                  )}
                </TableCell>
              </TableRow>
            )) : (
              <TableRow><TableCell colSpan={10} className="h-20 text-center text-muted-foreground">Tidak ada kontrak.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
