import type { Metadata } from "next";
import type { MonitoringRow } from "@mizuho/shared";
import { Forbidden, PageHeader } from "@/components/page-header";
import { UrlFilters, type UrlFilter } from "@/components/url-filters";
import { getAccess } from "@/lib/session";
import { branchItems, collectorItems, loadList, LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { MonitoringTable } from "./monitoring-table";

const TITLE = "Collector Monitoring";
export const metadata: Metadata = { title: TITLE };

/** Kontrak di LKH kolektor beserta jam datang/selesai kunjungan (database aplikasi lama). */
export default async function CollectorMonitoringPage({ searchParams }: PageProps<"/supervisor/collector-monitoring">) {
  const { view } = await getAccess("collector-monitoring");
  if (!view) return <><PageHeader title={TITLE} /><Forbidden /></>;
  const { result, error, options, param, page, pageSize } = await loadList<MonitoringRow>(
    "/supervisor/monitoring", await searchParams, ["branch", "collector", "dateFrom", "dateTo"],
  );
  const filters: UrlFilter[] = [
    { type: "select", name: "branch", label: "Cabang", items: branchItems(options), allLabel: "Semua cabang", resets: ["collector"] },
    { type: "select", name: "collector", label: "Kolektor", items: collectorItems(options, param("branch")), allLabel: "Semua kolektor" },
    { type: "date", name: "dateFrom", label: "Tgl LKH dari" },
    { type: "date", name: "dateTo", label: "Tgl LKH sampai" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title={TITLE} description="Kontrak yang ditugaskan di LKH kolektor, hasil kunjungan, dan jam datang/selesai." />
      <ReadOnlyNote />
      <LoadError message={error} />
      <MonitoringTable data={result.data} total={result.total} page={page} pageSize={pageSize} filters={<UrlFilters filters={filters} />} />
    </div>
  );
}
