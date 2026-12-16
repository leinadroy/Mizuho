"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { RECEIPT_STATUS_LABEL, type ReceiptRow, type ReceiptStatus } from "@mizuho/shared";
import { sortable } from "@/components/data-table/column-header";
import { DataTable } from "@/components/data-table/data-table";
import { RecordCard } from "@/components/data-table/record-card";
import { StatusBadge, type Tone } from "@/components/status-badge";
import { fmtDate, fmtLocal, fmtMoney } from "@/lib/format";
import type { WriteMode } from "@/lib/write-mode";
import { CancelReceiptButton } from "./cancel-button";

const sort = sortable<ReceiptRow>;
const TONE: Record<ReceiptStatus, Tone> = { ACTIVE: "green", REQUESTED: "amber", CANCELLED: "red", REJECTED: "gray" };
const Status = ({ s }: { s: ReceiptStatus }) => <StatusBadge tone={TONE[s]}>{RECEIPT_STATUS_LABEL[s]}</StatusBadge>;
const cashBank = (c: string | null) => (c === "C" ? "Cash" : c === "B" ? "Bank" : c ?? "");

const baseColumns: ColumnDef<ReceiptRow, unknown>[] = [
  { accessorKey: "status", ...sort("Status"), cell: ({ row }) => <Status s={row.original.status} /> },
  { accessorKey: "lkhNo", ...sort("No. LKH") },
  { accessorKey: "lkhDate", ...sort("Tgl LKH"), cell: ({ row }) => <span className="whitespace-nowrap">{fmtDate(row.original.lkhDate)}</span> },
  {
    accessorKey: "collName", ...sort("Kolektor"),
    cell: ({ row }) => <div className="leading-tight">{row.original.collName}<div className="text-xs text-muted-foreground">{row.original.collNik}</div></div>,
  },
  { accessorKey: "branchName", header: "Cabang", enableSorting: false },
  { accessorKey: "contractNo", ...sort("No. Kontrak") },
  { accessorKey: "receiptNo", ...sort("No. Kwitansi") },
  { accessorKey: "custName", ...sort("Nama Customer") },
  { accessorKey: "amount", ...sort("Jumlah"), cell: ({ row }) => <span className="tabular-nums">{fmtMoney(row.original.amount)}</span> },
  { accessorKey: "cashBank", header: "Cash/Bank", enableSorting: false, cell: ({ row }) => cashBank(row.original.cashBank) },
  { accessorKey: "paidAt", ...sort("Waktu Bayar"), cell: ({ row }) => <span className="whitespace-nowrap">{fmtLocal(row.original.paidAt)}</span> },
  { accessorKey: "cancelledBy", header: "Dibatalkan Oleh", enableSorting: false },
  { accessorKey: "comments", header: "Catatan", enableSorting: false },
];

const action = (r: ReceiptRow, mode: WriteMode) =>
  (r.status === "REQUESTED" || ((r.status === "ACTIVE" || r.status === "REJECTED") && r.canRequest)) ? <CancelReceiptButton r={r} mode={mode} /> : null;

const columnsFor = (mode: WriteMode): ColumnDef<ReceiptRow, unknown>[] => [
  { id: "action", header: "Aksi", enableSorting: false, cell: ({ row }) => action(row.original, mode) },
  ...baseColumns,
];

export function ReceiptTable({ mode, ...props }: { data: ReceiptRow[]; total: number; page: number; pageSize: number; filters: React.ReactNode; mode: WriteMode }) {
  const columns = useMemo(() => columnsFor(mode), [mode]);
  return (
    <DataTable
      columns={columns}
      {...props}
      searchPlaceholder="Cari LKH / kontrak / kwitansi / customer…"
      hiddenColumns={["branchName", "cancelledBy"]}
      renderCard={(r) => (
        <RecordCard
          actions={action(r, mode)}
          title={r.custName ?? r.contractNo}
          subtitle={`Kwitansi ${r.receiptNo} · ${r.contractNo}`}
          badge={<Status s={r.status} />}
          fields={[["Jumlah", fmtMoney(r.amount)], ["Kolektor", r.collName], ["LKH", r.lkhNo], ["Waktu Bayar", fmtLocal(r.paidAt)], ["Catatan", r.comments]]}
        />
      )}
    />
  );
}
