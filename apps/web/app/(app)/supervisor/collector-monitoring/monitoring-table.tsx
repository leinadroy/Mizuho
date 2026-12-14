"use client";

import type { ColumnDef } from "@tanstack/react-table";
import type { MonitoringRow } from "@mizuho/shared";
import { sortable } from "@/components/data-table/column-header";
import { DataTable } from "@/components/data-table/data-table";
import { RecordCard } from "@/components/data-table/record-card";
import { StatusBadge } from "@/components/status-badge";
import { fmtDate, fmtLocal, fmtMoney, fmtTime } from "@/lib/format";

const sort = sortable<MonitoringRow>;
const money = (n: number | null) => <span className="tabular-nums">{n === null ? "" : fmtMoney(n)}</span>;

/** Jam datang & selesai; tanggal ikut ditampilkan bila berbeda dari tanggal LKH. */
function visitTime(s: string | null, lkhDate: string | null) {
  if (!s) return <span className="text-muted-foreground">—</span>;
  return s.slice(0, 10) === lkhDate ? fmtTime(s) : fmtLocal(s);
}

const columns: ColumnDef<MonitoringRow, unknown>[] = [
  { accessorKey: "lkhDate", ...sort("Tgl LKH"), cell: ({ row }) => <span className="whitespace-nowrap">{fmtDate(row.original.lkhDate)}</span> },
  { accessorKey: "lkhNo", ...sort("No. LKH") },
  { accessorKey: "branchName", header: "Cabang", enableSorting: false },
  {
    accessorKey: "collName", ...sort("Kolektor"),
    cell: ({ row }) => <div className="leading-tight">{row.original.collName}<div className="text-xs text-muted-foreground">{row.original.collNik}</div></div>,
  },
  { accessorKey: "contractNo", ...sort("No Kontrak") },
  { accessorKey: "custName", ...sort("Nama Customer") },
  { accessorKey: "ambc", ...sort("AMBC"), cell: ({ row }) => money(row.original.ambc) },
  { accessorKey: "ac", ...sort("AC"), cell: ({ row }) => money(row.original.ac) },
  { accessorKey: "ovd", ...sort("OVD (hari)"), cell: ({ row }) => <span className="tabular-nums">{row.original.ovd ?? ""}</span> },
  { accessorKey: "dueDate", ...sort("Due Date"), cell: ({ row }) => fmtDate(row.original.dueDate) },
  { accessorKey: "parameter", ...sort("Parameter"), cell: ({ row }) => row.original.parameter ? <StatusBadge tone={row.original.parameter === "COL" ? "green" : "blue"}>{row.original.parameter}</StatusBadge> : null },
  { accessorKey: "timeIn", header: "Time In", enableSorting: false, cell: ({ row }) => visitTime(row.original.timeIn, row.original.lkhDate) },
  { accessorKey: "timeOut", header: "Time Out", enableSorting: false, cell: ({ row }) => visitTime(row.original.timeOut, row.original.lkhDate) },
  { accessorKey: "paid", header: "Diterima", enableSorting: false, cell: ({ row }) => money(row.original.paid) },
];

export function MonitoringTable(props: { data: MonitoringRow[]; total: number; page: number; pageSize: number; filters: React.ReactNode }) {
  return (
    <DataTable
      columns={columns}
      {...props}
      searchPlaceholder="Cari kontrak / customer / LKH…"
      hiddenColumns={["branchName", "ac", "lkhNo"]}
      renderCard={(r) => (
        <RecordCard
          title={r.custName ?? r.contractNo}
          subtitle={`${r.contractNo} · LKH ${r.lkhNo}`}
          badge={r.parameter ? <StatusBadge tone={r.parameter === "COL" ? "green" : "blue"}>{r.parameter}</StatusBadge> : undefined}
          fields={[
            ["Tgl LKH", fmtDate(r.lkhDate)],
            ["Kolektor", r.collName],
            ["AMBC", fmtMoney(r.ambc)],
            ["Due Date", fmtDate(r.dueDate)],
            ["Time In", r.timeIn ? fmtLocal(r.timeIn) : ""],
            ["Time Out", r.timeOut ? fmtLocal(r.timeOut) : ""],
          ]}
        />
      )}
    />
  );
}
