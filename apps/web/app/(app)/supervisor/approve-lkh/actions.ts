"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, runAction } from "@/lib/api";

/** Approve satu LKH lewat API (ditolak API selama LEGACY_WRITE_ENABLED belum `true`). */
export async function approveLkh(lkhNo: string) {
  const res = await runAction(() => apiFetch(`/supervisor/lkh/${encodeURIComponent(lkhNo)}/approve`, { method: "POST" }));
  if (res.ok) revalidatePath("/supervisor/approve-lkh", "layout");
  return res;
}
