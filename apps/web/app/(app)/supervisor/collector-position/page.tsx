import type { Metadata } from "next";
import type { PositionRow } from "@mizuho/shared";
import { Forbidden, PageHeader } from "@/components/page-header";
import { UrlFilters, type UrlFilter } from "@/components/url-filters";
import { getAccess } from "@/lib/session";
import { branchItems, collectorItems, loadList, LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { PositionTable } from "./position-table";

const TITLE = "Collector Position";
export const metadata: Metadata = { title: TITLE };

const hours = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i).map((h) => ({ value: String(h), label: `${String(h).padStart(2, "0")}:00` }));

/** Posisi GPS kolektor dari HP: posisi terakhir per kolektor, atau riwayat satu kolektor. */
export default async function CollectorPositionPage({ searchParams }: PageProps<"/supervisor/collector-position">) {
  const { view } = await getAccess("collector-position");
  if (!view) return <><PageHeader title={TITLE} /><Forbidden /></>;
  const { result, error, options, param, page, pageSize } = await loadList<PositionRow>(
    "/supervisor/positions", await searchParams, ["mode", "branch", "collector", "date", "hourFrom", "hourTo"],
  );
  const history = param("mode") === "history";
  const filters: UrlFilter[] = [
    { type: "select", name: "mode", label: "Tampilkan", items: [{ value: "history", label: "Riwayat posisi" }], allLabel: "Posisi terakhir" },
    { type: "select", name: "branch", label: "Cabang", items: branchItems(options), allLabel: "Semua cabang", resets: ["collector"] },
    { type: "select", name: "collector", label: "Kolektor", items: collectorItems(options, param("branch")), allLabel: history ? "Pilih kolektor" : "Semua kolektor" },
    { type: "date", name: "date", label: "Tanggal" },
    { type: "select", name: "hourFrom", label: "Jam dari", items: hours(1, 23), allLabel: "00:00" },
    { type: "select", name: "hourTo", label: "Jam sampai", items: hours(1, 23), allLabel: "24:00" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title={TITLE} description="Posisi GPS terakhir tiap kolektor, atau riwayat posisi satu kolektor pada tanggal tertentu." />
      <ReadOnlyNote>Peta belum ditampilkan di sini; klik koordinat untuk membuka Google Maps.</ReadOnlyNote>
      <LoadError message={error} />
      {history && !param("collector") && (
        <p className="rounded-md border p-3 text-sm text-muted-foreground">Pilih kolektor (dan tanggal) untuk melihat riwayat posisinya.</p>
      )}
      <PositionTable data={result.data} total={result.total} page={page} pageSize={pageSize} filters={<UrlFilters filters={filters} />} />
    </div>
  );
}
