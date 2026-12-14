"use client";

import type { ColumnDef } from "@tanstack/react-table";
import type { TestItem } from "@mizuho/shared";
import { ConfirmDelete } from "@/components/confirm-delete";
import { SortHeader } from "@/components/data-table/column-header";
import { DataTable } from "@/components/data-table/data-table";
import { RecordCard } from "@/components/data-table/record-card";
import { deleteTestItem } from "./actions";

const rupiah = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const waktu = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" });

function DeleteButton({ item }: { item: TestItem }) {
  return <ConfirmDelete title={`Hapus "${item.name}"?`} onConfirm={() => deleteTestItem(item.id)} />;
}

const columns = (canEdit: boolean): ColumnDef<TestItem, unknown>[] => [
  { accessorKey: "id", meta: { label: "ID" }, header: ({ column }) => <SortHeader column={column} title="ID" /> },
  { accessorKey: "name", meta: { label: "Nama" }, header: ({ column }) => <SortHeader column={column} title="Nama" /> },
  { accessorKey: "note", header: "Catatan", enableSorting: false, cell: ({ row }) => row.original.note ?? "—" },
  {
    accessorKey: "amount",
    meta: { label: "Jumlah" },
    header: ({ column }) => <SortHeader column={column} title="Jumlah" />,
    cell: ({ row }) => <span className="tabular-nums">{rupiah.format(row.original.amount)}</span>,
  },
  {
    accessorKey: "createdAt",
    meta: { label: "Dibuat" },
    header: ({ column }) => <SortHeader column={column} title="Dibuat" />,
    cell: ({ row }) => waktu.format(new Date(row.original.createdAt)),
  },
  ...(canEdit ? [{ id: "actions", header: "", enableHiding: false, enableSorting: false, cell: ({ row }) => <DeleteButton item={row.original} /> } satisfies ColumnDef<TestItem, unknown>] : []),
];

export function TestItemsTable({ canEdit, ...props }: { data: TestItem[]; total: number; page: number; pageSize: number; canEdit: boolean }) {
  return (
    <DataTable
      columns={columns(canEdit)}
      {...props}
      searchPlaceholder="Cari nama / catatan…"
      renderCard={(item) => (
        <RecordCard
          title={item.name}
          subtitle={`#${item.id} · ${waktu.format(new Date(item.createdAt))}`}
          fields={[["Jumlah", rupiah.format(item.amount)], ["Catatan", item.note]]}
          actions={canEdit ? <DeleteButton item={item} /> : undefined}
        />
      )}
    />
  );
}
