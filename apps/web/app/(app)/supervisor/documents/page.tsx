import type { Metadata } from "next";
import { DOC_TYPES, type DocumentRow } from "@mizuho/shared";
import { Forbidden, PageHeader } from "@/components/page-header";
import { UrlFilters, type UrlFilter } from "@/components/url-filters";
import { getAccess } from "@/lib/session";
import { branchItems, collectorItems, itemsOf, loadList, LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { DocumentTable } from "./document-table";

const TITLE = "Documents";
export const metadata: Metadata = { title: TITLE };

/** Dokumen yang diantar kolektor (SP1/SP2/SP3/SPK dan CC) beserta status validasinya. */
export default async function DocumentsPage({ searchParams }: PageProps<"/supervisor/documents">) {
  const { view } = await getAccess("documents");
  if (!view) return <><PageHeader title={TITLE} /><Forbidden /></>;
  const { result, error, options, param, page, pageSize } = await loadList<DocumentRow>(
    "/supervisor/documents", await searchParams, ["docType", "status", "branch", "collector", "dateFrom", "dateTo"],
  );
  const filters: UrlFilter[] = [
    { type: "select", name: "docType", label: "Doc. Type", items: itemsOf(DOC_TYPES), allLabel: "Semua dokumen" },
    { type: "select", name: "status", label: "Doc Status", items: [{ value: "PENDING", label: "Belum divalidasi" }, { value: "VAL", label: "Validated" }], allLabel: "Semua" },
    { type: "select", name: "branch", label: "Cabang", items: branchItems(options), allLabel: "Semua cabang", resets: ["collector"] },
    { type: "select", name: "collector", label: "Kolektor", items: collectorItems(options, param("branch")), allLabel: "Semua kolektor" },
    { type: "date", name: "dateFrom", label: "Tgl kirim dari" },
    { type: "date", name: "dateTo", label: "Tgl kirim sampai" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title={TITLE} description="Surat Peringatan dan Copy Contract yang sudah diantar kolektor, untuk divalidasi." />
      <ReadOnlyNote />
      <LoadError message={error} />
      <DocumentTable data={result.data} total={result.total} page={page} pageSize={pageSize} filters={<UrlFilters filters={filters} />} />
    </div>
  );
}
