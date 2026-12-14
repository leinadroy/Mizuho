import type { Metadata } from "next";
import type { ListResponse, TestItem } from "@mizuho/shared";
import { Forbidden, PageHeader } from "@/components/page-header";
import { apiFetch } from "@/lib/api";
import { listQuery } from "@/lib/list-params";
import { getAccess } from "@/lib/session";
import { TestItemForm } from "./test-item-form";
import { TestItemsTable } from "./test-items-table";

export const metadata: Metadata = { title: "Test Database" };

/** Halaman uji: baca, tambah, dan hapus baris tabel TestItem di SQL Server lewat API NestJS. */
export default async function TestPage({ searchParams }: PageProps<"/test">) {
  const { view, edit } = await getAccess("test");
  if (!view) return <><PageHeader title="Test Database" /><Forbidden /></>;
  const { page, pageSize, qs } = listQuery(await searchParams);
  const result = await apiFetch<ListResponse<TestItem>>(`/test-items?${qs}`);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Test Database"
        description="Tabel TestItem di SQL Server (database mizuho), lewat Next.js → NestJS → Prisma."
      />
      {edit && <TestItemForm />}
      <TestItemsTable data={result.data} total={result.total} page={page} pageSize={pageSize} canEdit={edit} />
    </div>
  );
}
