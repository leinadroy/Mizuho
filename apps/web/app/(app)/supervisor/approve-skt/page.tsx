import type { Metadata } from "next";
import { SKT_STATUSES, type SktRow } from "@mizuho/shared";
import { Forbidden, PageHeader } from "@/components/page-header";
import { UrlFilters, type UrlFilter } from "@/components/url-filters";
import { getAccess } from "@/lib/session";
import { branchItems, itemsOf, loadList, LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { SktTable } from "./skt-table";

const TITLE = "Approve SKT";
export const metadata: Metadata = { title: TITLE };

/** Surat Kuasa Tarik (SKT) per jaminan; status dihitung oleh view skt_list_v di database lama. */
export default async function ApproveSktPage({ searchParams }: PageProps<"/supervisor/approve-skt">) {
  const { view } = await getAccess("approve-skt");
  if (!view) return <><PageHeader title={TITLE} /><Forbidden /></>;
  const { result, error, options, page, pageSize } = await loadList<SktRow>(
    "/supervisor/skt", await searchParams, ["branch", "status", "dateFrom", "dateTo"],
  );
  const filters: UrlFilter[] = [
    { type: "select", name: "status", label: "Status SKT", items: itemsOf(SKT_STATUSES), allLabel: "Semua status" },
    { type: "select", name: "branch", label: "Cabang", items: branchItems(options), allLabel: "Semua cabang" },
    { type: "date", name: "dateFrom", label: "Effective dari" },
    { type: "date", name: "dateTo", label: "Effective sampai" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title={TITLE} description="Penugasan tarik unit (SKT), hasil eksekusi, dan status approval per jaminan." />
      <ReadOnlyNote />
      <LoadError message={error} />
      <SktTable data={result.data} total={result.total} page={page} pageSize={pageSize} filters={<UrlFilters filters={filters} />} />
    </div>
  );
}
