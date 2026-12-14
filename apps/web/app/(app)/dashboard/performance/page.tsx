import type { Metadata } from "next";
import type { CollectorPerformanceRow, DashboardResult } from "@mizuho/shared";
import { BulletBars } from "@/components/dashboard/bullet-bars";
import { Forbidden, PageHeader } from "@/components/page-header";
import { UrlFilters, type UrlFilter } from "@/components/url-filters";
import { branchItems, LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { getAccess } from "@/lib/session";
import { BY_ITEMS, loadDashboard, MetricTiles, rangeLabel, Section } from "../_shared";
import { MetricTable } from "../metric-table";

const TITLE = "Collector Performance";
export const metadata: Metadata = { title: TITLE };

/** Kinerja per kolektor (nominal atau penugasan), bisa dibatasi per cabang. */
export default async function CollectorPerformancePage({ searchParams }: PageProps<"/dashboard/performance">) {
  const { view } = await getAccess("dashboard-performance");
  if (!view) return <><PageHeader title={TITLE} /><Forbidden /></>;
  const { data, error, options, param } = await loadDashboard<DashboardResult<CollectorPerformanceRow>>(
    "/dashboard/performance", await searchParams, ["branch", "dateFrom", "dateTo"],
  );
  const byAmount = param("by") !== "assignment";
  const filters: UrlFilter[] = [
    { type: "select", name: "by", label: "Tampilkan", items: BY_ITEMS, allLabel: "Nominal (AMBC vs tertagih)" },
    { type: "select", name: "branch", label: "Cabang", items: branchItems(options), allLabel: "Semua cabang" },
    { type: "date", name: "dateFrom", label: "Tgl LKH dari" },
    { type: "date", name: "dateTo", label: "Tgl LKH sampai" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title={TITLE} description="Target dan realisasi per kolektor. Tanpa tanggal: tanggal LKH terakhir yang ada datanya." />
      <ReadOnlyNote>Urut dari yang paling banyak tertagih. Klik LKH History untuk melihat riwayat satu kolektor.</ReadOnlyNote>
      <UrlFilters filters={filters} />
      <LoadError message={error} />
      {data && (
        <>
          <MetricTiles m={data.total} />
          <Section title={byAmount ? "Tertagih vs target AMBC per kolektor" : "Kontrak dikunjungi vs ditugaskan per kolektor"} aside={rangeLabel(data.dateFrom, data.dateTo)}>
            <BulletBars
              rows={data.rows.slice(0, 30).map((r) => ({
                id: r.collNik, label: r.collName ?? r.collNik, sub: `${r.collNik} · ${r.branchName ?? ""}`,
                actual: byAmount ? r.collected : r.visited, target: byAmount ? r.targetAmount : r.assigned,
              }))}
              format={byAmount ? "money" : "count"}
              actualLabel={byAmount ? "Tertagih" : "Dikunjungi"}
              targetLabel={byAmount ? "Target AMBC" : "Ditugaskan"}
            />
            {data.rows.length > 30 && <p className="mt-3 text-xs text-muted-foreground">Grafik menampilkan 30 kolektor teratas; semua ada di tabel di bawah.</p>}
          </Section>
          <MetricTable
            rows={data.rows.map((r) => ({ ...r, key: r.collNik }))}
            total={data.total}
            head={["Kolektor", "Cabang", "LKH"]}
            cells={(r) => [
              <div key="c" className="leading-tight">{r.collName ?? "—"}<div className="text-xs text-muted-foreground">{r.collNik}</div></div>,
              r.branchName, r.lkhs,
            ]}
          />
        </>
      )}
    </div>
  );
}
