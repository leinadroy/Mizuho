import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { reportBySlug, REPORT_EXPORT_LIMIT, type ReportFilter } from "@mizuho/shared";
import { Forbidden, PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { UrlFilters, type UrlFilter } from "@/components/url-filters";
import { branchItems, collectorItems, itemsOf, loadList, LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { getAccess } from "@/lib/session";
import { ReportTable } from "./report-table";

export async function generateMetadata({ params }: PageProps<"/reports/[slug]">): Promise<Metadata> {
  return { title: reportBySlug((await params).slug)?.title ?? "Report" };
}

/** Semua laporan memakai halaman ini; isinya (filter, kolom) dari definisi di packages/shared/src/reports.ts. */
export default async function ReportPage({ params, searchParams }: PageProps<"/reports/[slug]">) {
  const def = reportBySlug((await params).slug);
  if (!def) notFound();
  const { view } = await getAccess(def.key);
  if (!view) return <><PageHeader title={def.title} /><Forbidden /></>;

  const sp = await searchParams;
  const { result, error, options, param, page, pageSize } = await loadList<Record<string, unknown>>(`/reports/${def.slug}`, sp, def.filters);

  const date = def.dateLabel ?? "Tanggal";
  const byName: Record<ReportFilter, UrlFilter> = {
    branch: { type: "select", name: "branch", label: "Cabang", items: branchItems(options), allLabel: "Semua cabang", resets: ["collector"] },
    collector: {
      type: "select", name: "collector", label: "Kolektor", items: collectorItems(options, param("branch")),
      allLabel: def.requiresCollector ? "Pilih kolektor" : "Semua kolektor",
    },
    dateFrom: { type: "date", name: "dateFrom", label: `${date} dari` },
    dateTo: { type: "date", name: "dateTo", label: `${date} sampai` },
    docType: { type: "select", name: "docType", label: "Jenis Dokumen", items: itemsOf(def.choices ?? []), allLabel: "Semua dokumen" },
    photoType: { type: "select", name: "photoType", label: "Jenis Foto", items: itemsOf(def.choices ?? []), allLabel: "Semua jenis" },
  };
  const filters = def.filters.map((f) => byName[f]);

  // Unduhan memakai filter, pencarian, dan urutan yang sedang tampil (tanpa halaman).
  const qs = new URLSearchParams();
  for (const k of ["search", "sort", "order", ...def.filters]) {
    const v = sp[k];
    if (typeof v === "string" && v) qs.set(k, v);
  }
  const waiting = def.requiresCollector && !param("collector");
  const exportHref = `/reports/${def.slug}/export${qs.size ? `?${qs}` : ""}`;

  return (
    <div className="space-y-4">
      <PageHeader
        title={def.title}
        description={def.description}
        actions={waiting || !result.total ? undefined : (
          <a href={exportHref} className={buttonVariants({ variant: "outline" })} download>
            <Download /> Unduh Excel
          </a>
        )}
      />
      <ReadOnlyNote>
        Unduh Excel berisi semua baris sesuai filter (maks. {REPORT_EXPORT_LIMIT.toLocaleString("id-ID")} baris).
        {def.slug.endsWith("photo") && " Gambar foto belum ditampilkan: file fotonya ada di server aplikasi lama."}
      </ReadOnlyNote>
      <LoadError message={error} />
      {waiting && <p className="text-sm text-muted-foreground">Pilih kolektor untuk menampilkan riwayat posisinya.</p>}
      <ReportTable slug={def.slug} data={result.data} total={result.total} page={page} pageSize={pageSize} filters={<UrlFilters filters={filters} />} />
    </div>
  );
}
