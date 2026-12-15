import type { Metadata } from "next";
import { RECEIPT_STATUS_LABEL, type ReceiptRow } from "@mizuho/shared";
import { Forbidden, PageHeader } from "@/components/page-header";
import { UrlFilters, type UrlFilter } from "@/components/url-filters";
import { getAccess } from "@/lib/session";
import { writeMode } from "@/lib/write-mode";
import { branchItems, collectorItems, itemsOf, loadList, LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { ReceiptTable } from "./receipt-table";

const TITLE = "Cancel Kwitansi";
export const metadata: Metadata = { title: TITLE };

/** Kwitansi yang dicetak kolektor dan status pembatalannya (pengajuan supervisor → approval administrator). */
export default async function CancelReceiptPage({ searchParams }: PageProps<"/supervisor/cancel-receipt">) {
  const { view, edit } = await getAccess("cancel-receipt");
  const mode = await writeMode("/supervisor/receipts/write-status", edit);
  if (!view) return <><PageHeader title={TITLE} /><Forbidden /></>;
  const { result, error, options, param, page, pageSize } = await loadList<ReceiptRow>(
    "/supervisor/receipts", await searchParams, ["status", "branch", "collector", "dateFrom", "dateTo"],
  );
  const filters: UrlFilter[] = [
    { type: "select", name: "status", label: "Status", items: itemsOf(RECEIPT_STATUS_LABEL), allLabel: "Semua status" },
    { type: "select", name: "branch", label: "Cabang", items: branchItems(options), allLabel: "Semua cabang", resets: ["collector"] },
    { type: "select", name: "collector", label: "Kolektor", items: collectorItems(options, param("branch")), allLabel: "Semua kolektor" },
    { type: "date", name: "dateFrom", label: "Tgl LKH dari" },
    { type: "date", name: "dateTo", label: "Tgl LKH sampai" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title={TITLE} description="Kwitansi pembayaran dari kolektor; pembatalan diajukan supervisor lalu disetujui administrator." />
      {mode === "off" && <ReadOnlyNote>Ajukan batal belum diaktifkan di server; pengajuan batal masih dilakukan di aplikasi lama.</ReadOnlyNote>}
      <LoadError message={error} />
      <ReceiptTable data={result.data} total={result.total} page={page} pageSize={pageSize} filters={<UrlFilters filters={filters} />} mode={mode} />
    </div>
  );
}
