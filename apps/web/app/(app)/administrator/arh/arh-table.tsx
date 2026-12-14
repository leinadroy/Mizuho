"use client";

import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import type { ArhRow } from "@mizuho/shared";
import { sortable } from "@/components/data-table/column-header";
import { DataTable } from "@/components/data-table/data-table";
import { RecordCard } from "@/components/data-table/record-card";

const sort = sortable<ArhRow>;
const href = (r: ArhRow) => `/administrator/arh/${encodeURIComponent(r.nik)}`;

const columns: ColumnDef<ArhRow, unknown>[] = [
  { accessorKey: "nik", ...sort("Employee NIK") },
  { accessorKey: "name", ...sort("Employee Name"), cell: ({ row }) => <Link href={href(row.original)} className="font-medium text-primary hover:underline">{row.original.name ?? row.original.nik}</Link> },
  { accessorKey: "branchName", ...sort("Branch Name") },
  { accessorKey: "email", header: "Email", enableSorting: false },
  { accessorKey: "collectors", ...sort("Jumlah Kolektor"), cell: ({ row }) => <span className="tabular-nums">{row.original.collectors}</span> },
];

export function ArhTable(props: { data: ArhRow[]; total: number; page: number; pageSize: number; filters: React.ReactNode }) {
  return (
    <DataTable
      columns={columns}
      {...props}
      searchPlaceholder="Cari NIK / nama…"
      renderCard={(r) => (
        <Link href={href(r)} className="block">
          <RecordCard title={r.name ?? r.nik} subtitle={r.nik} fields={[["Branch", r.branchName], ["Kolektor", r.collectors], ["Email", r.email]]} />
        </Link>
      )}
    />
  );
}
