"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, runAction } from "@/lib/api";

/** Setujui pengajuan batal kwitansi (fitur tulis `cancel-receipt`); catatan masuk ke cancelled_comments. */
export async function approveCancel(lkhNo: string, contractNo: string, comment: string) {
  const res = await runAction(() =>
    apiFetch("/administrator/cancel-requests/approve", { method: "POST", json: { lkhNo, contractNo, comment } }));
  if (res.ok) { revalidatePath("/administrator/cancel-approve"); revalidatePath("/supervisor/cancel-receipt"); }
  return res;
}
