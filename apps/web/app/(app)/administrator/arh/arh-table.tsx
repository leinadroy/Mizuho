"use client";

import Link from "next/link";
import { Pencil, Users } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import type { ArhRow } from "@mizuho/shared";
import { sortable } from "@/components/data-table/column-header";
import { DataTable } from "@/components/data-table/data-table";
import { RecordCard } from "@/components/data-table/record-card";
import { buttonVariants } from "@/components/ui/button";

const sort = sortable<ArhRow>;
const href = (r: ArhRow) => `/administrator/arh/${encodeURIComponent(r.nik)}`;
const editHref = (r: ArhRow) => `${href(r)}/edit`;

const EditLink = ({ row }: { row: ArhRow }) => (
  <div className="flex flex-wrap gap-2">
    <Link href={`${href(row)}/profile`} className={buttonVariants({ variant: "outline", size: "sm" })}><Pencil /> Edit</Link>
    <Link href={editHref(row)} className={buttonVariants({ variant: "outline", size: "sm" })}><Users /> Edit Collectors</Link>
  </div>
);

const actionColumn: ColumnDef<ArhRow, unknown> = {
  id: "actions", header: "Aksi", enableSorting: false, cell: ({ row }) => <EditLink row={row.original} />,
};

const baseColumns: ColumnDef<ArhRow, unknown>[] = [
  { accessorKey: "nik", ...sort("Employee NIK") },
  { accessorKey: "name", ...sort("Employee Name"), cell: ({ row }) => <Link href={href(row.original)} className="font-medium text-primary hover:underline">{row.original.name ?? row.original.nik}</Link> },
  { accessorKey: "branchName", ...sort("Branch Name") },
  { accessorKey: "email", header: "Email", enableSorting: false },
  { accessorKey: "collectors", ...sort("Jumlah Employee"), cell: ({ row }) => <span className="tabular-nums">{row.original.collectors}</span> },
];

const editColumns = [...baseColumns, actionColumn];

export function ArhTable({ canEdit, ...props }: { data: ArhRow[]; total: number; page: number; pageSize: number; filters: React.ReactNode; canEdit: boolean }) {
  return (
    <DataTable
      columns={canEdit ? editColumns : baseColumns}
      {...props}
      searchPlaceholder="Cari NIK / nama…"
      renderCard={(r) => (
        <div className="space-y-2">
          <Link href={href(r)} className="block">
            <RecordCard title={r.name ?? r.nik} subtitle={r.nik} fields={[["Branch", r.branchName], ["Employee", r.collectors], ["Email", r.email]]} />
          </Link>
          {canEdit && <EditLink row={r} />}
        </div>
      )}
    />
  );
}
