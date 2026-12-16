"use client";

import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import type { LkhRow } from "@mizuho/shared";
import { sortable } from "@/components/data-table/column-header";
import { DataTable } from "@/components/data-table/data-table";
import { RecordCard } from "@/components/data-table/record-card";
import { fmtDate, fmtLocal } from "@/lib/format";
import { useMemo } from "react";
import { ApproveLkhButton, type ApproveMode } from "./approve-button";
import { ReopenBatchButton } from "./reopen-button";
import { dataStatusLabel, LkhStatusBadge } from "./lkh-status";

const sort = sortable<LkhRow>;
const href = (r: LkhRow) => `/supervisor/approve-lkh/${encodeURIComponent(r.lkhNo)}`;

const columnsFor = (mode: ApproveMode): ColumnDef<LkhRow, unknown>[] => [
  { accessorKey: "lkhNo", ...sort("No. LKH"), cell: ({ row }) => <Link href={href(row.original)} className="font-medium text-primary hover:underline">{row.original.lkhNo}</Link> },
  { accessorKey: "lkhDate", ...sort("Tgl LKH"), cell: ({ row }) => <span className="whitespace-nowrap">{fmtDate(row.original.lkhDate)}</span> },
  { accessorKey: "branchName", ...sort("Cabang") },
  {
    accessorKey: "collName", ...sort("Kolektor"),
    cell: ({ row }) => <div className="leading-tight">{row.original.collName}<div className="text-xs text-muted-foreground">{row.original.collNik}</div></div>,
  },
  { accessorKey: "status", ...sort("Status"), cell: ({ row }) => <LkhStatusBadge status={row.original.status} /> },
  { accessorKey: "totalContracts", header: "Total Kontrak", enableSorting: false, cell: ({ row }) => <span className="tabular-nums">{row.original.totalContracts}</span> },
  { accessorKey: "visited", header: "Terkunjungi", enableSorting: false, cell: ({ row }) => <span className="tabular-nums">{row.original.visited}</span> },
  {
    id: "notVisited", header: "Tidak Terkunjungi", enableSorting: false,
    cell: ({ row }) => <span className="tabular-nums">{Math.max(0, row.original.totalContracts - row.original.visited)}</span>,
  },
  { accessorKey: "closeBatchDate", ...sort("Close Batch"), cell: ({ row }) => <span className="whitespace-nowrap">{fmtLocal(row.original.closeBatchDate)}</span> },
  { accessorKey: "dataStatus", header: "Kirim ke Inti", enableSorting: false, cell: ({ row }) => dataStatusLabel(row.original.dataStatus) },
  {
    id: "action", header: "", enableSorting: false,
    cell: ({ row }) => (row.original.status === "NEED_APPROVAL" ? (
      <div className="flex gap-1.5"><ApproveLkhButton lkhNo={row.original.lkhNo} mode={mode} size="sm" /><ReopenBatchButton lkhNo={row.original.lkhNo} mode={mode} /></div>
    ) : null),
  },
];

export function LkhTable({ mode, ...props }: { mode: ApproveMode; data: LkhRow[]; total: number; page: number; pageSize: number; filters: React.ReactNode }) {
  const columns = useMemo(() => columnsFor(mode), [mode]);
  return (
    <DataTable
      columns={columns}
      {...props}
      searchPlaceholder="Cari No. LKH / kolektor…"
      renderCard={(r) => (
        <Link href={href(r)} className="block">
          <RecordCard
            title={r.lkhNo}
            subtitle={`${fmtDate(r.lkhDate)} · ${r.collName ?? r.collNik ?? ""}`}
            badge={<LkhStatusBadge status={r.status} />}
            fields={[
              ["Cabang", r.branchName],
              ["Kontrak", `${r.visited} / ${r.totalContracts} terkunjungi`],
              ["Close Batch", fmtLocal(r.closeBatchDate)],
              ["Kirim ke Inti", dataStatusLabel(r.dataStatus)],
            ]}
          />
        </Link>
      )}
    />
  );
}
