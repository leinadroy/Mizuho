import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ArhCandidate, ArhDetail } from "@mizuho/shared";
import { Forbidden, PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { apiFetch, runAction } from "@/lib/api";
import { LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { getAccess } from "@/lib/session";
import { CollectorPicker } from "./collector-picker";

export const metadata: Metadata = { title: "Edit Collectors ARH" };

/** Edit Collectors: atur (lepas) kolektor yang dipegang satu Area Recovery Head (menulis ke database lama). */
export default async function ArhEditPage({ params }: PageProps<"/administrator/arh/[nik]/edit">) {
  const { view, edit } = await getAccess("arh");
  if (!view || !edit) return <><PageHeader title="Edit Collectors" /><Forbidden /></>;
  const nik = decodeURIComponent((await params).nik);
  const [detail, candidates] = await Promise.all([
    runAction(() => apiFetch<ArhDetail>(`/administrator/arh/${encodeURIComponent(nik)}`)),
    runAction(() => apiFetch<ArhCandidate[]>(`/administrator/arh/${encodeURIComponent(nik)}/collectors`)),
  ]);
  const back = <Link href={`/administrator/arh/${encodeURIComponent(nik)}`} className={buttonVariants({ variant: "outline" })}><ArrowLeft /> Kembali</Link>;
  if (!detail.ok) return <><PageHeader title="Edit Collectors" actions={back} /><LoadError message={detail.error} /></>;
  if (!candidates.ok) return <><PageHeader title="Edit Collectors" actions={back} /><LoadError message={candidates.error} /></>;
  const { arh, writeEnabled } = detail.data!;

  return (
    <div className="space-y-4">
      <PageHeader title={`Edit Collectors · ${arh.name ?? arh.nik}`} description={`Area Recovery Head · NIK ${arh.nik} · ${arh.branchName ?? ""}`} actions={back} />
      {writeEnabled ? (
        <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
          Daftar ini hanya kolektor yang sekarang di bawah ARH ini. Hilangkan centang untuk melepas kolektor; Simpan langsung mengubah data user di aplikasi lama.
        </p>
      ) : (
        <ReadOnlyNote>Edit Collectors belum diaktifkan di server (LEGACY_WRITE_ENABLED, fitur &quot;arh&quot;).</ReadOnlyNote>
      )}
      <CollectorPicker arhNik={arh.nik} candidates={candidates.data!} canSave={writeEnabled} />
    </div>
  );
}
