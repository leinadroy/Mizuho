"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { RECON_STATUS_LABEL, type ReconcileRow, type ReconStatus } from "@mizuho/shared";
import { sortable } from "@/components/data-table/column-header";
import { DataTable } from "@/components/data-table/data-table";
import { RecordCard } from "@/components/data-table/record-card";
import { StatusBadge, type Tone } from "@/components/status-badge";
import { fmtDate, fmtLocal, fmtMoney } from "@/lib/format";
import type { WriteMode } from "@/lib/write-mode";
import Link from "next/link";
import { Printer } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { CashBankButton } from "./cash-bank-button";
import { ReconcileButton } from "./reconcile-button";

const sort = sortable<ReconcileRow>;
const TONE: Record<ReconStatus, Tone> = { PENDING: "amber", RECONCILED: "green", CANCELLED: "red" };
const Status = ({ s }: { s: ReconStatus }) => <StatusBadge tone={TONE[s]}>{RECON_STATUS_LABEL[s]}</StatusBadge>;
const money = (n: number | null) => <span className="tabular-nums">{n == null ? "" : fmtMoney(n)}</span>;

const baseColumns: ColumnDef<ReconcileRow, unknown>[] = [
  { accessorKey: "status", ...sort("Status"), cell: ({ row }) => <Status s={row.original.status} /> },
  { accessorKey: "contractNo", ...sort("No Kontrak") },
  { accessorKey: "custName", ...sort("Nama Customer") },
  { accessorKey: "lkhNo", ...sort("No LKH") },
  { accessorKey: "lkhDate", ...sort("Tgl LKH"), cell: ({ row }) => <span className="whitespace-nowrap">{fmtDate(row.original.lkhDate)}</span> },
  {
    accessorKey: "collName", ...sort("Kolektor"),
    cell: ({ row }) => <div className="leading-tight">{row.original.collName ?? "—"}<div className="text-xs text-muted-foreground">{row.original.collNik}</div></div>,
  },
  { accessorKey: "receiptNo", ...sort("No Receipt") },
  { accessorKey: "parameter", header: "Parameter", enableSorting: false, cell: ({ row }) => <span title={row.original.parameterDesc ?? undefined}>{row.original.parameter}</span> },
  { accessorKey: "ambc", header: "AMBC", enableSorting: false, cell: ({ row }) => money(row.original.ambc) },
  { accessorKey: "receivedAmt", ...sort("Received"), cell: ({ row }) => money(row.original.receivedAmt) },
  { accessorKey: "reconAmount", ...sort("Amount (kasir)"), cell: ({ row }) => money(row.original.reconAmount) },
  { accessorKey: "difference", ...sort("Difference"), cell: ({ row }) => money(row.original.difference) },
  { accessorKey: "notes", header: "Notes", enableSorting: false },
  { accessorKey: "paidAt", ...sort("Waktu Bayar"), cell: ({ row }) => <span className="whitespace-nowrap">{fmtLocal(row.original.paidAt)}</span> },
  { accessorKey: "reconciledAt", ...sort("Waktu Rekon"), cell: ({ row }) => <span className="whitespace-nowrap">{fmtLocal(row.original.reconciledAt)}</span> },
  { accessorKey: "cashierNo", header: "No Sesi Kasir", enableSorting: false },
  { accessorKey: "branchName", header: "Cabang", enableSorting: false },
];

const print = (r: ReconcileRow) => (
  <Link href={`/print/tanda-terima/${encodeURIComponent(r.lkhNo)}`} target="_blank" className={buttonVariants({ size: "sm", variant: "outline" })}>
    <Printer /> Tanda Terima
  </Link>
);
const action = (r: ReconcileRow, mode: WriteMode) =>
  r.status === "PENDING" && r.receiptNo ? <ReconcileButton r={r} mode={mode} /> : r.status === "RECONCILED" ? print(r) : null;
const cashBank = (r: ReconcileRow, mode: WriteMode) =>
  r.status !== "CANCELLED" && r.receivedAmt > 0 ? <CashBankButton r={r} mode={mode} /> : <span>{r.cashBank === "BANK" ? "Bank" : r.cashBank ? "Cash" : ""}</span>;

const columnsFor = (mode: WriteMode): ColumnDef<ReconcileRow, unknown>[] => [
  { id: "action", header: "Aksi", enableSorting: false, cell: ({ row }) => action(row.original, mode) },
  { id: "cashBank", header: "Cash/Bank", enableSorting: false, cell: ({ row }) => cashBank(row.original, mode) },
  ...baseColumns,
];

export function ReconcileTable({ mode, ...props }: { data: ReconcileRow[]; total: number; page: number; pageSize: number; filters: React.ReactNode; mode: WriteMode }) {
  const columns = useMemo(() => columnsFor(mode), [mode]);
  return (
    <DataTable
      columns={columns}
      {...props}
      searchPlaceholder="Cari LKH / kontrak / kwitansi / customer…"
      hiddenColumns={["lkhDate", "ambc", "paidAt", "reconciledAt", "cashierNo", "branchName"]}
      renderCard={(r) => (
        <RecordCard
          actions={action(r, mode)}
          title={r.custName ?? r.contractNo}
          subtitle={`${r.contractNo} · ${r.lkhNo}`}
          badge={<Status s={r.status} />}
          fields={[
            ["Kwitansi", r.receiptNo], ["Kolektor", r.collName], ["Received", fmtMoney(r.receivedAmt)],
            ["Amount (kasir)", r.reconAmount == null ? null : fmtMoney(r.reconAmount)],
            ["Difference", r.difference == null ? null : fmtMoney(r.difference)], ["Notes", r.notes],
          ]}
        />
      )}
    />
  );
}
