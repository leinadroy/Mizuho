"use client";

import { useTransition } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { TestItem } from "@mizuho/shared";
import { SortHeader } from "@/components/data-table/column-header";
import { DataTable } from "@/components/data-table/data-table";
import { RecordCard } from "@/components/data-table/record-card";
import { Button } from "@/components/ui/button";
import { deleteTestItem } from "./actions";

const rupiah = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const waktu = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" });

function DeleteButton({ item }: { item: TestItem }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={`Hapus ${item.name}`}
      disabled={pending}
      onClick={() => {
        if (!confirm(`Hapus "${item.name}"?`)) return;
        startTransition(async () => {
          const res = await deleteTestItem(item.id);
          if (res.ok) toast.success("Data dihapus.");
          else toast.error(res.error);
        });
      }}
    >
      <Trash2 />
    </Button>
  );
}

const columns: ColumnDef<TestItem, unknown>[] = [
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
  { id: "actions", header: "", enableHiding: false, enableSorting: false, cell: ({ row }) => <DeleteButton item={row.original} /> },
];

export function TestItemsTable(props: { data: TestItem[]; total: number; page: number; pageSize: number }) {
  return (
    <DataTable
      columns={columns}
      {...props}
      searchPlaceholder="Cari nama / catatan…"
      renderCard={(item) => (
        <RecordCard
          title={item.name}
          subtitle={`#${item.id} · ${waktu.format(new Date(item.createdAt))}`}
          fields={[["Jumlah", rupiah.format(item.amount)], ["Catatan", item.note]]}
          actions={<DeleteButton item={item} />}
        />
      )}
    />
  );
}
