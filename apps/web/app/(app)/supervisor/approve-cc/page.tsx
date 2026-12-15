import type { Metadata } from "next";
import { CC_STATUS_LABEL, type CcRow } from "@mizuho/shared";
import { Forbidden, PageHeader } from "@/components/page-header";
import { UrlFilters, type UrlFilter } from "@/components/url-filters";
import { getAccess } from "@/lib/session";
import { approveDocMode } from "../approve-doc-mode";
import { branchItems, collectorItems, itemsOf, loadList, LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { CcTable } from "./cc-table";

const TITLE = "Approve CC";
export const metadata: Metadata = { title: TITLE };

/** Pengantaran Copy Contract (CC) ke nasabah dan status approval-nya. */
export default async function ApproveCcPage({ searchParams }: PageProps<"/supervisor/approve-cc">) {
  const { view, edit } = await getAccess("approve-cc");
  if (!view) return <><PageHeader title={TITLE} /><Forbidden /></>;
  const { result, error, options, param, page, pageSize } = await loadList<CcRow>(
    "/supervisor/cc", await searchParams, ["branch", "collector", "status", "delivered", "dateFrom", "dateTo"],
  );
  const filters: UrlFilter[] = [
    { type: "select", name: "status", label: "Status CC", items: itemsOf(CC_STATUS_LABEL), allLabel: "Semua status" },
    { type: "select", name: "delivered", label: "Delivered Status", items: [{ value: "1", label: "Delivered" }, { value: "0", label: "Not Delivered" }], allLabel: "Semua" },
    { type: "select", name: "branch", label: "Cabang", items: branchItems(options), allLabel: "Semua cabang", resets: ["collector"] },
    { type: "select", name: "collector", label: "Kolektor", items: collectorItems(options, param("branch")), allLabel: "Semua kolektor" },
    { type: "date", name: "dateFrom", label: "Created dari" },
    { type: "date", name: "dateTo", label: "Created sampai" },
  ];

  const mode = await approveDocMode("cc", edit);
  return (
    <div className="space-y-4">
      <PageHeader title={TITLE} description="Penugasan antar Copy Contract (CC), hasil pengantaran, dan status approval." />
      {mode === "off" && <ReadOnlyNote>Approve belum diaktifkan di server; approve masih dilakukan di aplikasi lama.</ReadOnlyNote>}
      <LoadError message={error} />
      <CcTable data={result.data} total={result.total} page={page} pageSize={pageSize} filters={<UrlFilters filters={filters} />} mode={mode} />
    </div>
  );
}
