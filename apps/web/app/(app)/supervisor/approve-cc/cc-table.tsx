"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { CC_STATUS_LABEL, type CcRow, type CcStatus } from "@mizuho/shared";
import { sortable } from "@/components/data-table/column-header";
import { DataTable } from "@/components/data-table/data-table";
import { RecordCard } from "@/components/data-table/record-card";
import { StatusBadge, type Tone } from "@/components/status-badge";
import { fmtLocal } from "@/lib/format";
import { ApproveDocButton } from "../approve-doc-button";
import type { ApproveMode } from "../approve-lkh/approve-button";

const sort = sortable<CcRow>;
const TONE: Record<CcStatus, Tone> = { ON_PROGRESS: "gray", NEED_APPROVAL: "amber", APPROVED: "green" };
const Status = ({ s }: { s: CcStatus }) => <StatusBadge tone={TONE[s]}>{CC_STATUS_LABEL[s]}</StatusBadge>;
const Delivered = ({ d }: { d: boolean | null }) =>
  d === null ? null : <StatusBadge tone={d ? "green" : "red"}>{d ? "Delivered" : "Not Delivered"}</StatusBadge>;

const baseColumns: ColumnDef<CcRow, unknown>[] = [
  { accessorKey: "status", ...sort("CC Status"), cell: ({ row }) => <Status s={row.original.status} /> },
  { accessorKey: "branchName", ...sort("Cabang") },
  {
    accessorKey: "collName", ...sort("Kolektor"),
    cell: ({ row }) => <div className="leading-tight">{row.original.collName}<div className="text-xs text-muted-foreground">{row.original.collNik}</div></div>,
  },
  { accessorKey: "createdAt", ...sort("Created Date"), cell: ({ row }) => <span className="whitespace-nowrap">{fmtLocal(row.original.createdAt)}</span> },
  { accessorKey: "ccId", ...sort("No CC") },
  { accessorKey: "contractNo", ...sort("No Kontrak") },
  { accessorKey: "custName", ...sort("Nama Customer") },
  { accessorKey: "sendDate", ...sort("Tgl Kirim"), cell: ({ row }) => <span className="whitespace-nowrap">{fmtLocal(row.original.sendDate)}</span> },
  { accessorKey: "receivedBy", header: "Diterima Oleh", enableSorting: false },
  { accessorKey: "delivered", header: "Delivered Status", enableSorting: false, cell: ({ row }) => <Delivered d={row.original.delivered} /> },
  { accessorKey: "remarks", header: "Catatan", enableSorting: false },
];

const approve = (r: CcRow, mode: ApproveMode) => r.status === "NEED_APPROVAL"
  ? <ApproveDocButton kind="cc" label={`CC ${r.ccId} / ${r.contractNo}`} keys={{ ccId: r.ccId, contractNo: r.contractNo }} mode={mode} />
  : null;

const columnsFor = (mode: ApproveMode): ColumnDef<CcRow, unknown>[] => [
  { id: "approve", header: "Approval", enableSorting: false, cell: ({ row }) => approve(row.original, mode) },
  ...baseColumns,
];

export function CcTable({ mode, ...props }: { data: CcRow[]; total: number; page: number; pageSize: number; filters: React.ReactNode; mode: ApproveMode }) {
  const columns = useMemo(() => columnsFor(mode), [mode]);
  return (
    <DataTable
      columns={columns}
      {...props}
      searchPlaceholder="Cari No CC / kontrak / customer…"
      hiddenColumns={["remarks", "sendDate"]}
      renderCard={(r) => (
        <RecordCard
          actions={approve(r, mode)}
          title={r.custName ?? r.contractNo}
          subtitle={`${r.contractNo} · CC ${r.ccId}`}
          badge={<Status s={r.status} />}
          fields={[
            ["Cabang", r.branchName],
            ["Kolektor", r.collName],
            ["Created", fmtLocal(r.createdAt)],
            ["Diterima Oleh", r.receivedBy],
            ["Delivered", r.delivered === null ? "" : r.delivered ? "Delivered" : "Not Delivered"],
          ]}
        />
      )}
    />
  );
}
