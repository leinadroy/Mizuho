"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { reportBySlug, type ReportColumn } from "@mizuho/shared";
import { sortable } from "@/components/data-table/column-header";
import { DataTable } from "@/components/data-table/data-table";
import { RecordCard } from "@/components/data-table/record-card";
import { fmtDate, fmtLocal, fmtMoney } from "@/lib/format";

type Row = Record<string, unknown>;

function show(col: ReportColumn, v: unknown): React.ReactNode {
  if (v === null || v === undefined || v === "") return "";
  switch (col.type) {
    case "date": return <span className="whitespace-nowrap">{fmtDate(String(v))}</span>;
    case "datetime": return <span className="whitespace-nowrap">{fmtLocal(String(v))}</span>;
    case "money": return <span className="tabular-nums">{fmtMoney(Number(v))}</span>;
    case "number": return <span className="tabular-nums">{Number(v).toLocaleString("id-ID")}</span>;
    default: return String(v);
  }
}

/** Link Google Maps bila baris punya koordinat yang terisi (0,0 = GPS kosong). */
function mapsLink(r: Row) {
  const lat = Number(r.latitude), lng = Number(r.longitude);
  if (!r.latitude || !r.longitude || !Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;
  return (
    <a href={`https://www.google.com/maps?q=${lat},${lng}`} target="_blank" rel="noreferrer" className="whitespace-nowrap text-primary hover:underline">
      Buka peta
    </a>
  );
}

/** Tabel generik untuk satu laporan: kolom, format, dan kolom tersembunyi dari definisi laporan. */
export function ReportTable({ slug, ...props }: { slug: string; data: Row[]; total: number; page: number; pageSize: number; filters: React.ReactNode }) {
  const def = reportBySlug(slug)!;
  const hasCoords = def.columns.some((c) => c.key === "latitude");

  const columns = useMemo<ColumnDef<Row, unknown>[]>(() => {
    const cols: ColumnDef<Row, unknown>[] = def.columns.map((c) => ({
      id: c.key,
      accessorFn: (r: Row) => r[c.key],
      ...(c.sortable ? sortable<Row>(c.label) : { header: c.label, enableSorting: false }),
      cell: ({ row }) => show(c, row.original[c.key]),
    }));
    if (hasCoords) cols.push({ id: "map", header: "Peta", enableSorting: false, cell: ({ row }) => mapsLink(row.original) });
    return cols;
  }, [def, hasCoords]);

  const [first, second, ...rest] = def.columns.filter((c) => !c.hidden);
  return (
    <DataTable
      columns={columns}
      {...props}
      searchPlaceholder={def.searchPlaceholder}
      hiddenColumns={def.columns.filter((c) => c.hidden).map((c) => c.key)}
      renderCard={(r) => (
        <RecordCard
          title={show(first, r[first.key]) || "—"}
          subtitle={second ? show(second, r[second.key]) : undefined}
          fields={[
            ...rest.slice(0, 6).map((c) => [c.label, show(c, r[c.key])] as [string, React.ReactNode]),
            ...(hasCoords ? [["Peta", mapsLink(r)] as [string, React.ReactNode]] : []),
          ]}
        />
      )}
    />
  );
}
