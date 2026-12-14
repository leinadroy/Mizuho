"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { MapPin } from "lucide-react";
import type { PositionRow } from "@mizuho/shared";
import { sortable } from "@/components/data-table/column-header";
import { DataTable } from "@/components/data-table/data-table";
import { RecordCard } from "@/components/data-table/record-card";
import { fmtLocal } from "@/lib/format";

const sort = sortable<PositionRow>;

/** Koordinat → tautan Google Maps (tab baru). Koordinat tidak valid ditampilkan apa adanya. */
function MapLink({ r }: { r: PositionRow }) {
  const lat = Number(r.latitude), lng = Number(r.longitude);
  if (!r.latitude || !r.longitude || !Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
    return <span className="text-muted-foreground">{r.latitude || "—"}{r.longitude ? `, ${r.longitude}` : ""}</span>;
  }
  return (
    <a href={`https://www.google.com/maps?q=${lat},${lng}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
      <MapPin className="size-3.5" /> {lat.toFixed(5)}, {lng.toFixed(5)}
    </a>
  );
}

const columns: ColumnDef<PositionRow, unknown>[] = [
  {
    accessorKey: "collName", ...sort("Kolektor"),
    cell: ({ row }) => <div className="leading-tight">{row.original.collName}<div className="text-xs text-muted-foreground">{row.original.collNik}</div></div>,
  },
  { accessorKey: "branchName", ...sort("Cabang") },
  { accessorKey: "at", ...sort("Waktu"), cell: ({ row }) => <span className="whitespace-nowrap">{fmtLocal(row.original.at)}</span> },
  { id: "map", header: "Lokasi", enableSorting: false, cell: ({ row }) => <MapLink r={row.original} /> },
];

export function PositionTable(props: { data: PositionRow[]; total: number; page: number; pageSize: number; filters: React.ReactNode }) {
  return (
    <DataTable
      columns={columns}
      {...props}
      searchPlaceholder="Cari kolektor…"
      renderCard={(r) => (
        <RecordCard
          title={r.collName ?? r.collNik}
          subtitle={`${r.collNik} · ${r.branchName ?? ""}`}
          fields={[["Waktu", fmtLocal(r.at)], ["Lokasi", <MapLink key="m" r={r} />]]}
        />
      )}
    />
  );
}
