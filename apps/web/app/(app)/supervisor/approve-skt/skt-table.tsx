"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import type { SktRow, SktStatus } from "@mizuho/shared";
import { sortable } from "@/components/data-table/column-header";
import { DataTable } from "@/components/data-table/data-table";
import { RecordCard } from "@/components/data-table/record-card";
import { StatusBadge, type Tone } from "@/components/status-badge";
import { fmtDate } from "@/lib/format";
import { ApproveDocButton } from "../approve-doc-button";
import { CancelSktButton } from "./cancel-skt-button";
import type { ApproveMode } from "../approve-lkh/approve-button";

const sort = sortable<SktRow>;
const TONE: Record<SktStatus, Tone> = {
  "NEED APPROVAL": "amber", "ON PROGRESS": "blue", APPROVED: "green", EXPIRED: "gray", FAILED: "red", "-": "gray",
};
const Status = ({ s }: { s: SktStatus }) => <StatusBadge tone={TONE[s] ?? "gray"}>{s}</StatusBadge>;

const baseColumns: ColumnDef<SktRow, unknown>[] = [
  { accessorKey: "status", ...sort("SKT Status"), cell: ({ row }) => <Status s={row.original.status} /> },
  { accessorKey: "branchName", ...sort("Cabang") },
  { accessorKey: "sktNo", ...sort("No SKT") },
  { accessorKey: "contractNo", ...sort("No Contract") },
  { accessorKey: "custName", ...sort("Nama Customer") },
  { accessorKey: "effectiveDate", ...sort("Effective Date"), cell: ({ row }) => <span className="whitespace-nowrap">{fmtDate(row.original.effectiveDate)}</span> },
  { accessorKey: "expiredDate", ...sort("Expired Date"), cell: ({ row }) => <span className="whitespace-nowrap">{fmtDate(row.original.expiredDate)}</span> },
  { accessorKey: "ovdDays", ...sort("OVD (hari)"), cell: ({ row }) => <span className="tabular-nums">{row.original.ovdDays ?? ""}</span> },
  { accessorKey: "executor", header: "Executor", enableSorting: false },
  { accessorKey: "staffExecutor", header: "Staff Executor", enableSorting: false },
  { accessorKey: "source", header: "Internal/Eksternal", enableSorting: false },
  { accessorKey: "collateralNo", header: "Collateral No", enableSorting: false },
  { accessorKey: "repoStatus", header: "Hasil Eksekusi", enableSorting: false },
];

const approve = (r: SktRow, mode: ApproveMode) => r.status === "NEED APPROVAL" && r.collateralNo
  ? <ApproveDocButton kind="skt" label={`SKT ${r.sktNo} / ${r.collateralNo}`} keys={{ sktNo: r.sktNo, collateralNo: r.collateralNo }} mode={mode} />
  : r.status === "ON PROGRESS" && r.collateralNo
    ? <CancelSktButton sktNo={r.sktNo} collateralNo={r.collateralNo} mode={mode} />
    : null;

const columnsFor = (mode: ApproveMode): ColumnDef<SktRow, unknown>[] => [
  { id: "approve", header: "Approval", enableSorting: false, cell: ({ row }) => approve(row.original, mode) },
  ...baseColumns,
];

export function SktTable({ mode, ...props }: { data: SktRow[]; total: number; page: number; pageSize: number; filters: React.ReactNode; mode: ApproveMode }) {
  const columns = useMemo(() => columnsFor(mode), [mode]);
  return (
    <DataTable
      columns={columns}
      {...props}
      searchPlaceholder="Cari SKT / kontrak / customer / executor…"
      hiddenColumns={["ovdDays", "source"]}
      renderCard={(r) => (
        <RecordCard
          title={r.custName ?? r.contractNo}
          subtitle={`SKT ${r.sktNo} · ${r.contractNo ?? ""}`}
          badge={<Status s={r.status} />}
          actions={approve(r, mode)}
          fields={[
            ["Cabang", r.branchName],
            ["Effective", fmtDate(r.effectiveDate)],
            ["Expired", fmtDate(r.expiredDate)],
            ["Executor", r.executor],
            ["Staff Executor", r.staffExecutor],
            ["Hasil", r.repoStatus],
          ]}
        />
      )}
    />
  );
}
