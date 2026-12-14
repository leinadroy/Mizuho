import type { Metadata } from "next";
import { LKH_STATUS_LABEL, type DashboardResult, type LkhHistoryRow } from "@mizuho/shared";
import { BulletBars } from "@/components/dashboard/bullet-bars";
import { Forbidden, PageHeader } from "@/components/page-header";
import { UrlFilters, type UrlFilter } from "@/components/url-filters";
import { fmtDate } from "@/lib/format";
import { branchItems, collectorItems, LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { getAccess } from "@/lib/session";
import { BY_ITEMS, loadDashboard, MetricTiles, rangeLabel, Section } from "../_shared";
import { MetricTable } from "../metric-table";

const TITLE = "LKH History";
export const metadata: Metadata = { title: TITLE };

/** Riwayat LKH satu kolektor: target dan realisasi per LKH. */
export default async function LkhHistoryPage({ searchParams }: PageProps<"/dashboard/lkh-history">) {
  const { view } = await getAccess("dashboard-lkh-history");
  if (!view) return <><PageHeader title={TITLE} /><Forbidden /></>;
  const { data, error, options, param } = await loadDashboard<DashboardResult<LkhHistoryRow>>(
    "/dashboard/lkh-history", await searchParams, ["collector", "dateFrom", "dateTo"],
  );
  const byAmount = param("by") !== "assignment";
  const filters: UrlFilter[] = [
    { type: "select", name: "branch", label: "Cabang", items: branchItems(options), allLabel: "Semua cabang", resets: ["collector"] },
    { type: "select", name: "collector", label: "Kolektor", items: collectorItems(options, param("branch")), allLabel: "Pilih kolektor" },
    { type: "select", name: "by", label: "Tampilkan", items: BY_ITEMS, allLabel: "Nominal (AMBC vs tertagih)" },
    { type: "date", name: "dateFrom", label: "Tgl LKH dari" },
    { type: "date", name: "dateTo", label: "Tgl LKH sampai" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title={TITLE} description="Riwayat LKH per kolektor. Tanpa tanggal: 30 hari sampai LKH terakhir kolektor itu." />
      <ReadOnlyNote />
      <UrlFilters filters={filters} />
      <LoadError message={error} />
      {!param("collector") && <p className="text-sm text-muted-foreground">Pilih kolektor untuk menampilkan riwayat LKH-nya.</p>}
      {data && param("collector") && (
        <>
          <MetricTiles m={data.total} />
          <Section title={byAmount ? "Tertagih vs target AMBC per LKH" : "Kontrak dikunjungi vs ditugaskan per LKH"} aside={rangeLabel(data.dateFrom, data.dateTo)}>
            <BulletBars
              rows={data.rows.map((r) => ({
                id: r.lkhNo, label: fmtDate(r.lkhDate), sub: LKH_STATUS_LABEL[r.status],
                actual: byAmount ? r.collected : r.visited, target: byAmount ? r.targetAmount : r.assigned,
              }))}
              format={byAmount ? "money" : "count"}
              actualLabel={byAmount ? "Tertagih" : "Dikunjungi"}
              targetLabel={byAmount ? "Target AMBC" : "Ditugaskan"}
              empty="Kolektor ini tidak punya LKH pada rentang tanggal itu."
            />
          </Section>
          <MetricTable
            rows={data.rows.map((r) => ({ ...r, key: r.lkhNo }))}
            total={data.total}
            head={["Tgl LKH", "No. LKH", "Status"]}
            cells={(r) => [<span key="d" className="whitespace-nowrap">{fmtDate(r.lkhDate)}</span>, r.lkhNo, LKH_STATUS_LABEL[r.status]]}
          />
        </>
      )}
    </div>
  );
}
