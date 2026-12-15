import type { Metadata } from "next";
import { LKH_STATUS_LABEL, type LkhRow } from "@mizuho/shared";
import { Forbidden, PageHeader } from "@/components/page-header";
import { UrlFilters, type UrlFilter } from "@/components/url-filters";
import { getAccess } from "@/lib/session";
import { branchItems, collectorItems, itemsOf, loadList, LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { approveMode } from "./approve-mode";
import { LkhTable } from "./lkh-table";

const TITLE = "Approve LKH";
export const metadata: Metadata = { title: TITLE };

/** Daftar LKH; yang sudah close batch menunggu approval supervisor sebelum dikirim ke sistem inti. */
export default async function ApproveLkhPage({ searchParams }: PageProps<"/supervisor/approve-lkh">) {
  const { view, edit } = await getAccess("approve-lkh");
  if (!view) return <><PageHeader title={TITLE} /><Forbidden /></>;
  const [{ result, error, options, param, page, pageSize }, mode] = await Promise.all([
    loadList<LkhRow>("/supervisor/lkh", await searchParams, ["branch", "collector", "status", "dateFrom", "dateTo"]),
    approveMode(edit),
  ]);
  const filters: UrlFilter[] = [
    { type: "select", name: "status", label: "Status", items: itemsOf(LKH_STATUS_LABEL), allLabel: "Semua status" },
    { type: "select", name: "branch", label: "Cabang", items: branchItems(options), allLabel: "Semua cabang", resets: ["collector"] },
    { type: "select", name: "collector", label: "Kolektor", items: collectorItems(options, param("branch")), allLabel: "Semua kolektor" },
    { type: "date", name: "dateFrom", label: "Tgl LKH dari" },
    { type: "date", name: "dateTo", label: "Tgl LKH sampai" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title={TITLE} description="LKH yang sudah close batch menunggu approval; setelah approve, hasil kunjungan dikirim ke sistem inti." />
      {mode !== "on" && <ReadOnlyNote>Tombol Approve belum mengubah data: approve masih dilakukan di aplikasi lama.</ReadOnlyNote>}
      <LoadError message={error} />
      <LkhTable mode={mode} data={result.data} total={result.total} page={page} pageSize={pageSize} filters={<UrlFilters filters={filters} />} />
    </div>
  );
}
