"use server";

import { revalidatePath } from "next/cache";
import type { CreateTestItem, TestItem } from "@mizuho/shared";
import { apiFetch, runAction } from "@/lib/api";

// Otorisasi di API (menu "test", butuh hak edit untuk tambah/hapus).
export async function createTestItem(input: CreateTestItem) {
  const res = await runAction(() => apiFetch<TestItem>("/test-items", { method: "POST", json: input }));
  if (res.ok) revalidatePath("/test");
  return res;
}

export async function deleteTestItem(id: number) {
  const res = await runAction(() => apiFetch<void>(`/test-items/${id}`, { method: "DELETE" }));
  if (res.ok) revalidatePath("/test");
  return res;
}
