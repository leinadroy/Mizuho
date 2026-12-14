import type { Metadata } from "next";
import type { ArhRow } from "@mizuho/shared";
import { Forbidden, PageHeader } from "@/components/page-header";
import { UrlFilters, type UrlFilter } from "@/components/url-filters";
import { branchItems, loadAdminList, LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { getAccess } from "@/lib/session";
import { ArhTable } from "./arh-table";

const TITLE = "Area Recovery Head";
export const metadata: Metadata = { title: TITLE };

/** Daftar Area Recovery Head (ARH) dan jumlah kolektor di bawahnya. */
export default async function ArhPage({ searchParams }: PageProps<"/administrator/arh">) {
  const { view } = await getAccess("arh");
  if (!view) return <><PageHeader title={TITLE} /><Forbidden /></>;
  const { result, error, options, page, pageSize } = await loadAdminList<ArhRow>("/administrator/arh", await searchParams, ["branch"]);
  const filters: UrlFilter[] = [{ type: "select", name: "branch", label: "Cabang", items: branchItems(options), allLabel: "Semua cabang" }];

  return (
    <div className="space-y-4">
      <PageHeader title={TITLE} description="Kepala area penagihan dan kolektor yang dipegangnya. Klik nama untuk melihat daftar kolektor." />
      <ReadOnlyNote>Pengaturan kolektor per ARH masih dilakukan di aplikasi lama.</ReadOnlyNote>
      <LoadError message={error} />
      <ArhTable data={result.data} total={result.total} page={page} pageSize={pageSize} filters={<UrlFilters filters={filters} />} />
    </div>
  );
}
