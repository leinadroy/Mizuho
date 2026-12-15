import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import type { LegacyUserRow } from "@mizuho/shared";
import { Forbidden, PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { UrlFilters, type UrlFilter } from "@/components/url-filters";
import { branchItems, loadAdminList, LoadError } from "@/lib/legacy-list";
import { getAccess } from "@/lib/session";
import { LegacyUsersTable } from "./legacy-users-table";

const TITLE = "User Access Manager";
export const metadata: Metadata = { title: TITLE };

/** User aplikasi lama (HP & web lama): role, cabang, atasan, dan status aktif. Password tidak pernah ditampilkan. */
export default async function LegacyUsersPage({ searchParams }: PageProps<"/administrator/users">) {
  const { view, edit } = await getAccess("legacy-users");
  if (!view) return <><PageHeader title={TITLE} /><Forbidden /></>;
  const { result, error, options, page, pageSize } = await loadAdminList<LegacyUserRow>(
    "/administrator/users", await searchParams, ["role", "status", "branch"],
  );
  const filters: UrlFilter[] = [
    { type: "select", name: "role", label: "User Role", items: options.roles.map((r) => ({ value: r.code, label: r.name })), allLabel: "Semua role" },
    { type: "select", name: "status", label: "User Status", items: [{ value: "ACTIVE", label: "Aktif" }, { value: "INACTIVE", label: "Nonaktif" }], allLabel: "Semua status" },
    { type: "select", name: "branch", label: "Cabang", items: branchItems(options), allLabel: "Semua cabang" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title={TITLE} description="User aplikasi mobile collection lama (kolektor, supervisor, kasir, admin). Login Mizuho sendiri ada di Security → Users."
        actions={edit ? <Link href="/administrator/users/new" className={buttonVariants()}><Plus /> Tambah User</Link> : undefined} />
      <LoadError message={error} />
      <LegacyUsersTable data={result.data} total={result.total} page={page} pageSize={pageSize} filters={<UrlFilters filters={filters} />} canEdit={edit} />
    </div>
  );
}
