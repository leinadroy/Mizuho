"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, runAction } from "@/lib/api";

const done = () => { revalidatePath("/supervisor/cancel-receipt"); revalidatePath("/administrator/cancel-approve"); };

/** Ajukan batal satu kwitansi (fitur tulis `cancel-receipt`); catatan masuk ke cancelled_comments. */
export async function requestCancel(lkhNo: string, contractNo: string, comment: string) {
  const res = await runAction(() => apiFetch("/supervisor/receipts/cancel", { method: "POST", json: { lkhNo, contractNo, comment } }));
  if (res.ok) done();
  return res;
}

/** Tarik pengajuan batal yang masih menunggu admin. */
export async function withdrawCancel(lkhNo: string, contractNo: string, comment: string) {
  const res = await runAction(() => apiFetch("/supervisor/receipts/cancel/withdraw", { method: "POST", json: { lkhNo, contractNo, comment } }));
  if (res.ok) done();
  return res;
}
