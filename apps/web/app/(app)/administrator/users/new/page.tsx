import type { Metadata } from "next";
import { Forbidden, PageHeader } from "@/components/page-header";
import { LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { getAccess } from "@/lib/session";
import { loadUserFormOptions } from "../load-options";
import { CreateUserForm } from "../user-form";

export const metadata: Metadata = { title: "Tambah User" };

/** Tambah user aplikasi lama dari master karyawan. */
export default async function NewLegacyUserPage() {
  const { view, edit } = await getAccess("legacy-users");
  if (!view || !edit) return <><PageHeader title="Tambah User" /><Forbidden /></>;
  const res = await loadUserFormOptions();
  if ("error" in res) return <><PageHeader title="Tambah User" /><LoadError message={res.error} /></>;
  return (
    <div className="space-y-4">
      <PageHeader title="Tambah User" description="User aplikasi mobile collection (HP & web lama) untuk karyawan yang belum punya user." />
      {res.writeEnabled ? (
        <p className="max-w-3xl rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
          User langsung dibuat di aplikasi lama. Password awal = Default Password di Mobile Setup; user menggantinya sendiri di HP.
        </p>
      ) : <ReadOnlyNote>Tambah user belum diaktifkan di server (LEGACY_WRITE_ENABLED, fitur &quot;users&quot;).</ReadOnlyNote>}
      <CreateUserForm options={res.options} canSave={res.writeEnabled} />
    </div>
  );
}
