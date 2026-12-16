"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, runAction } from "@/lib/api";

/** Approve satu LKH lewat API (ditolak API selama saklarnya terkunci). */
export async function approveLkh(lkhNo: string) {
  const res = await runAction(() => apiFetch(`/supervisor/lkh/${encodeURIComponent(lkhNo)}/approve`, { method: "POST" }));
  if (res.ok) revalidatePath("/supervisor/approve-lkh", "layout");
  return res;
}

/** Re Open Batch satu LKH (close_batch = 'N'); saklar Approve LKH. */
export async function reopenBatch(lkhNo: string) {
  const res = await runAction(() => apiFetch(`/supervisor/lkh/${encodeURIComponent(lkhNo)}/reopen`, { method: "POST" }));
  if (res.ok) revalidatePath("/supervisor/approve-lkh", "layout");
  return res;
}
