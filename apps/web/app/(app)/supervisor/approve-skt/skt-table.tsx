"use client";

import type { ColumnDef } from "@tanstack/react-table";
import type { SktRow, SktStatus } from "@mizuho/shared";
import { sortable } from "@/components/data-table/column-header";
import { DataTable } from "@/components/data-table/data-table";
import { RecordCard } from "@/components/data-table/record-card";
import { StatusBadge, type Tone } from "@/components/status-badge";
import { fmtDate } from "@/lib/format";

const sort = sortable<SktRow>;
const TONE: Record<SktStatus, Tone> = {
  "NEED APPROVAL": "amber", "ON PROGRESS": "blue", APPROVED: "green", EXPIRED: "gray", FAILED: "red", "-": "gray",
};
const Status = ({ s }: { s: SktStatus }) => <StatusBadge tone={TONE[s] ?? "gray"}>{s}</StatusBadge>;

const columns: ColumnDef<SktRow, unknown>[] = [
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
  { accessorKey: "status", ...sort("SKT Status"), cell: ({ row }) => <Status s={row.original.status} /> },
];

export function SktTable(props: { data: SktRow[]; total: number; page: number; pageSize: number; filters: React.ReactNode }) {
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
