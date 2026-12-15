"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, runAction } from "@/lib/api";

/** Setujui / tolak pengajuan batal kwitansi (fitur tulis `cancel-receipt`). */
export async function decideCancel(lkhNo: string, contractNo: string, approve: boolean, comment: string) {
  const res = await runAction(() =>
    apiFetch("/administrator/cancel-requests/decide", { method: "POST", json: { lkhNo, contractNo, approve, comment } }));
  if (res.ok) { revalidatePath("/administrator/cancel-approve"); revalidatePath("/supervisor/cancel-receipt"); }
  return res;
}
