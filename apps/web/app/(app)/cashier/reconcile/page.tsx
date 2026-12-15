import type { Metadata } from "next";
import { RECON_STATUS_LABEL, type ReconcileRow, type ReconcileSummary } from "@mizuho/shared";
import { Forbidden, PageHeader } from "@/components/page-header";
import { UrlFilters, type UrlFilter } from "@/components/url-filters";
import { fmtMoney } from "@/lib/format";
import { branchItems, collectorItems, itemsOf, loadList, LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { getAccess } from "@/lib/session";
import { writeMode } from "@/lib/write-mode";
import { ReconcileTable } from "./reconcile-table";

const TITLE = "Reconcile";
export const metadata: Metadata = { title: TITLE };

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums">{value}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Rekonsiliasi setoran kolektor oleh kasir: kwitansi kolektor dibandingkan dengan uang yang diterima kasir. */
export default async function ReconcilePage({ searchParams }: PageProps<"/cashier/reconcile">) {
  const { view, edit } = await getAccess("cashier-reconcile");
  const mode = await writeMode("/cashier/write-status", edit);
  if (!view) return <><PageHeader title={TITLE} /><Forbidden /></>;
  const { result, error, options, param, page, pageSize } = await loadList<ReconcileRow, { summary: ReconcileSummary }>(
    "/cashier/reconcile", await searchParams, ["status", "branch", "collector", "dateFrom", "dateTo"],
  );
  const filters: UrlFilter[] = [
    { type: "select", name: "status", label: "Status Rekon", items: itemsOf(RECON_STATUS_LABEL), allLabel: "Semua status" },
    { type: "select", name: "branch", label: "Cabang", items: branchItems(options), allLabel: "Semua cabang", resets: ["collector"] },
    { type: "select", name: "collector", label: "Kolektor", items: collectorItems(options, param("branch")), allLabel: "Semua kolektor" },
    { type: "date", name: "dateFrom", label: "Tgl LKH dari" },
    { type: "date", name: "dateTo", label: "Tgl LKH sampai" },
  ];
  const s = result.summary;

  return (
    <div className="space-y-4">
      <PageHeader title={TITLE} description="Kwitansi yang diterima kolektor dibandingkan dengan setoran yang diterima kasir, per kontrak." />
      {mode === "off" && <ReadOnlyNote>Input rekon belum diaktifkan di server; rekon masih dilakukan di aplikasi lama.</ReadOnlyNote>}
      <LoadError message={error} />
      {s && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Stat label="Penerimaan Cash" value={fmtMoney(s.cash)} />
          <Stat label="Penerimaan Bank" value={fmtMoney(s.bank)} />
          <Stat label="Received Amount" value={fmtMoney(s.received)} hint={`${s.receipts} kwitansi; yang batal tidak dihitung`} />
          <Stat label="Total Amount (kasir)" value={fmtMoney(s.reconAmount)} hint={`${s.reconciled} kwitansi sudah rekon`} />
          <Stat label="Total Difference" value={fmtMoney(s.difference)} />
        </div>
      )}
      <ReconcileTable data={result.data} total={result.total} page={page} pageSize={pageSize} filters={<UrlFilters filters={filters} />} mode={mode} />
    </div>
  );
}
