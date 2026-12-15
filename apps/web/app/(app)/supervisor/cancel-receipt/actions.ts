"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, runAction } from "@/lib/api";

/** Ajukan batal satu kwitansi (fitur tulis `cancel-receipt`). */
export async function requestCancel(lkhNo: string, contractNo: string, comment: string) {
  const res = await runAction(() => apiFetch("/supervisor/receipts/cancel", { method: "POST", json: { lkhNo, contractNo, comment } }));
  if (res.ok) { revalidatePath("/supervisor/cancel-receipt"); revalidatePath("/administrator/cancel-approve"); }
  return res;
}
