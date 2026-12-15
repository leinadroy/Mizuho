import type { Metadata } from "next";
import { CANCEL_STATUS_LABEL, type CancelRequestRow } from "@mizuho/shared";
import { Forbidden, PageHeader } from "@/components/page-header";
import { UrlFilters, type UrlFilter } from "@/components/url-filters";
import { branchItems, itemsOf, loadAdminList, LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { getAccess } from "@/lib/session";
import { writeMode } from "@/lib/write-mode";
import { CancelRequestTable } from "./cancel-request-table";

const TITLE = "Cancel Approve";
export const metadata: Metadata = { title: TITLE };

/** Pengajuan batal kwitansi dari supervisor yang menunggu (atau sudah mendapat) keputusan administrator. */
export default async function CancelApprovePage({ searchParams }: PageProps<"/administrator/cancel-approve">) {
  const { view, edit } = await getAccess("cancel-approve");
  const mode = await writeMode("/administrator/cancel-write-status", edit);
  if (!view) return <><PageHeader title={TITLE} /><Forbidden /></>;
  const { result, error, options, page, pageSize } = await loadAdminList<CancelRequestRow>(
    "/administrator/cancel-requests", await searchParams, ["status", "branch", "dateFrom", "dateTo"],
  );
  const filters: UrlFilter[] = [
    { type: "select", name: "status", label: "Status", items: itemsOf(CANCEL_STATUS_LABEL), allLabel: "Semua status" },
    { type: "select", name: "branch", label: "Cabang", items: branchItems(options), allLabel: "Semua cabang" },
    { type: "date", name: "dateFrom", label: "Diajukan dari" },
    { type: "date", name: "dateTo", label: "Diajukan sampai" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title={TITLE} description="Pengajuan batal kwitansi dari supervisor. Kwitansi yang disetujui batal dikirim ke sistem inti dengan nominal 0." />
      {mode === "off" && <ReadOnlyNote>Setujui / tolak belum diaktifkan di server; keputusan batal masih dilakukan di aplikasi lama.</ReadOnlyNote>}
      <LoadError message={error} />
      <CancelRequestTable data={result.data} total={result.total} page={page} pageSize={pageSize} filters={<UrlFilters filters={filters} />} mode={mode} />
    </div>
  );
}
