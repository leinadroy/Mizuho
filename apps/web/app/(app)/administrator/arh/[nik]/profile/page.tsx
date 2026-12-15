import type { Metadata } from "next";
import type { AdministratorOptions, ArhDetail, ArhProfile } from "@mizuho/shared";
import { Forbidden, PageHeader } from "@/components/page-header";
import { apiFetch, runAction } from "@/lib/api";
import { LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { getAccess } from "@/lib/session";
import { ArhProfileForm } from "./arh-profile-form";

export const metadata: Metadata = { title: "Edit Area Recovery Head" };

/** Edit data karyawan ARH (nama, email, cabang, no. HP, jabatan, status) di tabel user aplikasi lama. */
export default async function ArhProfilePage({ params }: PageProps<"/administrator/arh/[nik]/profile">) {
  const { view, edit } = await getAccess("arh");
  if (!view || !edit) return <><PageHeader title="Edit Area Recovery Head" /><Forbidden /></>;
  const nik = decodeURIComponent((await params).nik);
  const path = `/administrator/arh/${encodeURIComponent(nik)}`;
  const [profile, detail, options] = await Promise.all([
    runAction(() => apiFetch<ArhProfile>(`${path}/profile`)),
    runAction(() => apiFetch<ArhDetail>(path)),
    runAction(() => apiFetch<AdministratorOptions>("/administrator/options")),
  ]);
  if (!profile.ok) return <><PageHeader title="Edit Area Recovery Head" /><LoadError message={profile.error} /></>;
  if (!options.ok) return <><PageHeader title="Edit Area Recovery Head" /><LoadError message={options.error} /></>;
  const { nik: empNik, userId, ...initial } = profile.data!;
  const writeEnabled = detail.ok && detail.data!.writeEnabled;

  return (
    <div className="space-y-4">
      <PageHeader title={`Edit Area Recovery Head · ${initial.name || empNik}`} description={`Employee NIK ${empNik}`} />
      {writeEnabled ? (
        <p className="max-w-3xl rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
          Save langsung mengubah data user ini di aplikasi lama.
        </p>
      ) : (
        <ReadOnlyNote>Edit belum diaktifkan di server (LEGACY_WRITE_ENABLED, fitur &quot;arh&quot;).</ReadOnlyNote>
      )}
      <ArhProfileForm nik={empNik} userId={userId} initial={initial} branches={options.data!.branches} canSave={writeEnabled} />
    </div>
  );
}
