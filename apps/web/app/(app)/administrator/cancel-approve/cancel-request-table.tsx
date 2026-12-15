"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { CANCEL_STATUS_LABEL, type CancelRequestRow, type CancelStatus } from "@mizuho/shared";
import { sortable } from "@/components/data-table/column-header";
import { DataTable } from "@/components/data-table/data-table";
import { RecordCard } from "@/components/data-table/record-card";
import { StatusBadge, type Tone } from "@/components/status-badge";
import { fmtDate, fmtLocal, fmtMoney } from "@/lib/format";
import type { WriteMode } from "@/lib/write-mode";
import { DecideCancelButtons } from "./decide-buttons";

const sort = sortable<CancelRequestRow>;
const TONE: Record<CancelStatus, Tone> = { REQUESTED: "amber", APPROVED: "red", REJECTED: "gray" };
const Status = ({ s }: { s: CancelStatus }) => <StatusBadge tone={TONE[s]}>{CANCEL_STATUS_LABEL[s]}</StatusBadge>;
const person = (name: string | null, nik: string | null) =>
  nik ? <div className="leading-tight">{name ?? "—"}<div className="text-xs text-muted-foreground">{nik}</div></div> : null;

const baseColumns: ColumnDef<CancelRequestRow, unknown>[] = [
  { accessorKey: "status", ...sort("Status"), cell: ({ row }) => <Status s={row.original.status} /> },
  { accessorKey: "requestedAt", ...sort("Diajukan"), cell: ({ row }) => <span className="whitespace-nowrap">{fmtLocal(row.original.requestedAt)}</span> },
  { accessorKey: "lkhNo", ...sort("No. LKH") },
  { accessorKey: "lkhDate", ...sort("Tgl LKH"), cell: ({ row }) => <span className="whitespace-nowrap">{fmtDate(row.original.lkhDate)}</span> },
  { accessorKey: "contractNo", ...sort("No. Kontrak") },
  { accessorKey: "receiptNo", ...sort("No. Kwitansi") },
  { accessorKey: "custName", ...sort("Nama Customer") },
  { accessorKey: "amount", ...sort("Jumlah"), cell: ({ row }) => <span className="tabular-nums">{fmtMoney(row.original.amount)}</span> },
  { id: "spv", header: "Nama SPV", enableSorting: false, cell: ({ row }) => person(row.original.spvName, row.original.spvNik) },
  { accessorKey: "collName", ...sort("Nama Collector"), cell: ({ row }) => person(row.original.collName, row.original.collNik) },
  { accessorKey: "branchName", header: "Cabang", enableSorting: false },
  { accessorKey: "adminNik", header: "Admin", enableSorting: false },
  { accessorKey: "decidedAt", ...sort("Diputuskan"), cell: ({ row }) => <span className="whitespace-nowrap">{fmtLocal(row.original.decidedAt)}</span> },
  { accessorKey: "comments", header: "Catatan", enableSorting: false },
];

const action = (r: CancelRequestRow, mode: WriteMode) => (r.status === "REQUESTED") ? <DecideCancelButtons r={r} mode={mode} /> : null;

const columnsFor = (mode: WriteMode): ColumnDef<CancelRequestRow, unknown>[] => [
  { id: "action", header: "Aksi", enableSorting: false, cell: ({ row }) => action(row.original, mode) },
  ...baseColumns,
];

export function CancelRequestTable({ mode, ...props }: { data: CancelRequestRow[]; total: number; page: number; pageSize: number; filters: React.ReactNode; mode: WriteMode }) {
  const columns = useMemo(() => columnsFor(mode), [mode]);
  return (
    <DataTable
      columns={columns}
      {...props}
      searchPlaceholder="Cari LKH / kontrak / kwitansi / customer…"
      hiddenColumns={["lkhDate", "branchName"]}
      renderCard={(r) => (
        <RecordCard
          actions={action(r, mode)}
          title={r.custName ?? r.contractNo}
          subtitle={`${r.contractNo}${r.receiptNo ? ` · Kwitansi ${r.receiptNo}` : ""}`}
          badge={<Status s={r.status} />}
          fields={[["Diajukan", fmtLocal(r.requestedAt)], ["SPV", r.spvName], ["Collector", r.collName], ["Jumlah", fmtMoney(r.amount)], ["Diputuskan", fmtLocal(r.decidedAt)]]}
        />
      )}
    />
  );
}
