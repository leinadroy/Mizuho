import type { Metadata } from "next";
import Link from "next/link";
import type { ListResponse, TestItem } from "@mizuho/shared";
import { apiFetch, ApiError } from "@/lib/api";
import { listQuery } from "@/lib/list-params";
import { TestItemForm } from "./test-item-form";
import { TestItemsTable } from "./test-items-table";

export const metadata: Metadata = { title: "Test Database" };

/** Halaman uji: baca, tambah, dan hapus baris tabel TestItem di SQL Server lewat API NestJS. */
export default async function TestPage({ searchParams }: PageProps<"/test">) {
  const { page, pageSize, qs } = listQuery(await searchParams);
  let result: ListResponse<TestItem> | null = null;
  let error: string | null = null;
  try {
    result = await apiFetch<ListResponse<TestItem>>(`/test-items?${qs}`, { auth: false });
  } catch (e) {
    error = e instanceof ApiError ? e.message : String(e);
  }

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-6">
      <div className="space-y-1">
        <Link href="/" className="text-sm text-muted-foreground hover:underline">← Status</Link>
        <h1 className="text-2xl font-semibold">Test Database</h1>
        <p className="text-sm text-muted-foreground">
          Tabel <code>TestItem</code> di SQL Server (database <code>mizuho</code>), lewat Next.js → NestJS → Prisma.
        </p>
      </div>

      <TestItemForm />

      {error ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">{error}</p>
      ) : (
        <TestItemsTable data={result!.data} total={result!.total} page={page} pageSize={pageSize} />
      )}
    </main>
  );
}
