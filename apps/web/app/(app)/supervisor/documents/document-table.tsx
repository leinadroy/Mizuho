"use client";

import type { ColumnDef } from "@tanstack/react-table";
import type { DocumentRow } from "@mizuho/shared";
import { sortable } from "@/components/data-table/column-header";
import { DataTable } from "@/components/data-table/data-table";
import { RecordCard } from "@/components/data-table/record-card";
import { StatusBadge } from "@/components/status-badge";
import { fmtLocal } from "@/lib/format";

const sort = sortable<DocumentRow>;
const Valid = ({ v }: { v: boolean }) => <StatusBadge tone={v ? "green" : "amber"}>{v ? "Validated" : "Belum divalidasi"}</StatusBadge>;

const columns: ColumnDef<DocumentRow, unknown>[] = [
  { accessorKey: "docType", ...sort("Doc Type"), cell: ({ row }) => <StatusBadge tone="blue">{row.original.docType}</StatusBadge> },
  { accessorKey: "validated", header: "Doc Status", enableSorting: false, cell: ({ row }) => <Valid v={row.original.validated} /> },
  { accessorKey: "docNo", ...sort("No Pengiriman") },
  { accessorKey: "contractNo", ...sort("No Kontrak") },
  { accessorKey: "custName", ...sort("Nama Customer") },
  {
    accessorKey: "collName", ...sort("Kolektor"),
    cell: ({ row }) => <div className="leading-tight">{row.original.collName}<div className="text-xs text-muted-foreground">{row.original.collNik}</div></div>,
  },
  { accessorKey: "branchName", ...sort("Cabang") },
  { accessorKey: "lkhNo", header: "No. LKH", enableSorting: false },
  { accessorKey: "sendDate", ...sort("Tgl Kirim"), cell: ({ row }) => <span className="whitespace-nowrap">{fmtLocal(row.original.sendDate)}</span> },
  { accessorKey: "receivedBy", header: "Diterima Oleh", enableSorting: false },
];

export function DocumentTable(props: { data: DocumentRow[]; total: number; page: number; pageSize: number; filters: React.ReactNode }) {
  return (
    <DataTable
      columns={columns}
      {...props}
      searchPlaceholder="Cari no surat / kontrak / customer / penerima…"
      hiddenColumns={["lkhNo"]}
      renderCard={(r) => (
        <RecordCard
          title={r.custName ?? r.contractNo}
          subtitle={`${r.docType} ${r.docNo} · ${r.contractNo}`}
          badge={<Valid v={r.validated} />}
          fields={[["Kolektor", r.collName], ["Cabang", r.branchName], ["Tgl Kirim", fmtLocal(r.sendDate)], ["Diterima Oleh", r.receivedBy]]}
        />
      )}
    />
  );
}
