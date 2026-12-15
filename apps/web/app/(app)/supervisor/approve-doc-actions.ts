"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, runAction } from "@/lib/api";

/** Approve satu CC atau satu jaminan SKT lewat API (ditolak API selama fiturnya belum ada di LEGACY_WRITE_ENABLED). */
export async function approveDoc(kind: "cc" | "skt", keys: { ccId: string; contractNo: string } | { sktNo: string; collateralNo: string }) {
  const res = await runAction(() => apiFetch(`/supervisor/${kind}/approve`, { method: "POST", json: keys }));
  if (res.ok) revalidatePath(`/supervisor/approve-${kind}`);
  return res;
}
