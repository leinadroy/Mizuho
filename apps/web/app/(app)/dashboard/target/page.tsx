import type { Metadata } from "next";
import type { BranchTargetRow, DashboardResult } from "@mizuho/shared";
import { BulletBars } from "@/components/dashboard/bullet-bars";
import { Forbidden, PageHeader } from "@/components/page-header";
import { UrlFilters, type UrlFilter } from "@/components/url-filters";
import { LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { getAccess } from "@/lib/session";
import { BY_ITEMS, loadDashboard, MetricTiles, rangeLabel, Section } from "../_shared";
import { MetricTable } from "../metric-table";

const TITLE = "Daily Target";
export const metadata: Metadata = { title: TITLE };

/** Target harian per cabang: nominal (AMBC vs tertagih) atau penugasan (kontrak vs dikunjungi). */
export default async function DailyTargetPage({ searchParams }: PageProps<"/dashboard/target">) {
  const { view } = await getAccess("dashboard-target");
  if (!view) return <><PageHeader title={TITLE} /><Forbidden /></>;
  const { data, error, param } = await loadDashboard<DashboardResult<BranchTargetRow>>("/dashboard/target", await searchParams, ["dateFrom", "dateTo"]);
  const byAmount = param("by") !== "assignment";
  const filters: UrlFilter[] = [
    { type: "select", name: "by", label: "Tampilkan", items: BY_ITEMS, allLabel: "Nominal (AMBC vs tertagih)" },
    { type: "date", name: "dateFrom", label: "Tgl LKH dari" },
    { type: "date", name: "dateTo", label: "Tgl LKH sampai" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title={TITLE} description="Target penagihan per cabang dibandingkan realisasinya. Tanpa tanggal: tanggal LKH terakhir yang ada datanya." />
      <ReadOnlyNote>Target = isi LKH dari sistem inti; realisasi = hasil kunjungan dan pembayaran dari HP kolektor.</ReadOnlyNote>
      <UrlFilters filters={filters} />
      <LoadError message={error} />
      {data && (
        <>
          <MetricTiles m={data.total} />
          <Section title={byAmount ? "Tertagih vs target AMBC per cabang" : "Kontrak dikunjungi vs ditugaskan per cabang"} aside={rangeLabel(data.dateFrom, data.dateTo)}>
            <BulletBars
              rows={data.rows.map((r) => ({
                id: r.branchId, label: r.branchName ?? r.branchId, sub: `${r.collectors} kolektor`,
                actual: byAmount ? r.collected : r.visited, target: byAmount ? r.targetAmount : r.assigned,
              }))}
              format={byAmount ? "money" : "count"}
              actualLabel={byAmount ? "Tertagih" : "Dikunjungi"}
              targetLabel={byAmount ? "Target AMBC" : "Ditugaskan"}
            />
          </Section>
          <MetricTable
            rows={data.rows.map((r) => ({ ...r, key: r.branchId }))}
            total={data.total}
            head={["Cabang", "Kolektor"]}
            cells={(r) => [r.branchName ?? r.branchId, r.collectors]}
          />
        </>
      )}
    </div>
  );
}
