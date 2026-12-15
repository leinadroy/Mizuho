import type { Metadata } from "next";
import type { LegacyUserProfile, MobileSetting } from "@mizuho/shared";
import { Forbidden, PageHeader } from "@/components/page-header";
import { apiFetch, runAction } from "@/lib/api";
import { LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { getAccess } from "@/lib/session";
import { loadUserFormOptions } from "../load-options";
import { EditUserForm } from "../user-form";

export const metadata: Metadata = { title: "Edit User" };

/** Ubah / nonaktifkan / buka blokir satu user aplikasi lama. */
export default async function EditLegacyUserPage({ params }: PageProps<"/administrator/users/[userId]">) {
  const { view, edit } = await getAccess("legacy-users");
  if (!view) return <><PageHeader title="Edit User" /><Forbidden /></>;
  const userId = decodeURIComponent((await params).userId);
  const [profile, opts, setup] = await Promise.all([
    runAction(() => apiFetch<LegacyUserProfile>(`/administrator/users/${encodeURIComponent(userId)}`)),
    loadUserFormOptions(),
    runAction(() => apiFetch<MobileSetting[]>("/mobile-setup")),
  ]);
  if (!profile.ok) return <><PageHeader title="Edit User" /><LoadError message={profile.error} /></>;
  if ("error" in opts) return <><PageHeader title="Edit User" /><LoadError message={opts.error} /></>;
  const { userId: id, nik, failedAttempt, spvName, ...initial } = profile.data!;
  const maxRaw = setup.ok ? setup.data!.find((s) => s.key === "MAX_FAILED_ATTEMPT")?.value1 : undefined;
  const maxFailed = maxRaw && /^\d+$/.test(maxRaw.trim()) ? Number(maxRaw) : null;
  const canSave = edit && opts.writeEnabled;

  return (
    <div className="space-y-4">
      <PageHeader title={`Edit User · ${initial.name || id}`} description={`User ID ${id}`} />
      {canSave ? (
        <p className="max-w-3xl rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
          Save langsung mengubah user ini di aplikasi lama (HP & web). Password tidak diubah di sini.
        </p>
      ) : <ReadOnlyNote>{edit ? "Ubah user belum diaktifkan di server (LEGACY_WRITE_ENABLED, fitur \"users\")." : "Role Anda hanya boleh melihat."}</ReadOnlyNote>}
      <EditUserForm userId={id} nik={nik} failedAttempt={failedAttempt} maxFailed={maxFailed} initial={initial} spvName={spvName}
        options={opts.options} canSave={canSave} />
    </div>
  );
}
