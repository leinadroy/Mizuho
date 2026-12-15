"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import type { LegacyUserRow } from "@mizuho/shared";
import { sortable } from "@/components/data-table/column-header";
import { DataTable } from "@/components/data-table/data-table";
import { RecordCard } from "@/components/data-table/record-card";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { fmtLocal } from "@/lib/format";

const sort = sortable<LegacyUserRow>;
export const ActiveBadge = ({ active }: { active: boolean }) =>
  <StatusBadge tone={active ? "green" : "gray"}>{active ? "Aktif" : "Nonaktif"}</StatusBadge>;

export const legacyUserColumns: ColumnDef<LegacyUserRow, unknown>[] = [
  { accessorKey: "active", header: "Status", enableSorting: false, cell: ({ row }) => <ActiveBadge active={row.original.active} /> },
  { accessorKey: "nik", ...sort("Employee NIK"), cell: ({ row }) => row.original.nik ?? row.original.userId },
  { accessorKey: "name", ...sort("Employee Name") },
  { accessorKey: "branchName", ...sort("Branch"), cell: ({ row }) => row.original.branchName ?? row.original.branchId },
  { accessorKey: "roleName", ...sort("Role"), cell: ({ row }) => row.original.roleName ?? row.original.role },
  { accessorKey: "jabatan", header: "Jabatan", enableSorting: false },
  { accessorKey: "email", ...sort("Email") },
  {
    accessorKey: "spvName", ...sort("Atasan"),
    cell: ({ row }) => row.original.spvNik
      ? <div className="leading-tight">{row.original.spvName ?? "—"}<div className="text-xs text-muted-foreground">{row.original.spvNik}</div></div>
      : null,
  },
  { accessorKey: "userId", header: "User ID", enableSorting: false },
  { accessorKey: "failedAttempt", header: "Gagal Login", enableSorting: false, cell: ({ row }) => <span className="tabular-nums">{row.original.failedAttempt ?? ""}</span> },
  { accessorKey: "lastChangePwd", header: "Ganti Password", enableSorting: false, cell: ({ row }) => <span className="whitespace-nowrap">{fmtLocal(row.original.lastChangePwd)}</span> },
];

export function legacyUserCard(r: LegacyUserRow) {
  return (
    <RecordCard
      title={r.name ?? r.userId}
      subtitle={`${r.nik ?? r.userId} · ${r.roleName ?? r.role ?? ""}`}
      badge={<ActiveBadge active={r.active} />}
      fields={[["Branch", r.branchName ?? r.branchId], ["Email", r.email], ["Atasan", r.spvName], ["Jabatan", r.jabatan]]}
    />
  );
}

const editHref = (r: LegacyUserRow) => `/administrator/users/${encodeURIComponent(r.userId)}`;
const editColumns: ColumnDef<LegacyUserRow, unknown>[] = [
  ...legacyUserColumns,
  {
    id: "actions", header: "Aksi", enableSorting: false,
    cell: ({ row }) => <Link href={editHref(row.original)} className={buttonVariants({ variant: "outline", size: "sm" })}><Pencil /> Edit</Link>,
  },
];

export function LegacyUsersTable({ canEdit = false, ...props }: { data: LegacyUserRow[]; total: number; page: number; pageSize: number; filters: React.ReactNode; canEdit?: boolean }) {
  return (
    <DataTable
      columns={canEdit ? editColumns : legacyUserColumns}
      {...props}
      searchPlaceholder="Cari NIK / nama / email…"
      hiddenColumns={["userId", "failedAttempt", "lastChangePwd", "jabatan"]}
      renderCard={canEdit ? (r) => <Link href={editHref(r)} className="block">{legacyUserCard(r)}</Link> : legacyUserCard}
    />
  );
}
