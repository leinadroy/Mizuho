"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, runAction } from "@/lib/api";

/** Rekon satu kwitansi (fitur tulis `reconcile`). */
export async function reconcileReceipt(lkhNo: string, contractNo: string, amount: number, note: string) {
  const res = await runAction(() =>
    apiFetch<{ cashierNo: string; difference: number }>("/cashier/reconcile", { method: "POST", json: { lkhNo, contractNo, amount, note } }));
  if (res.ok) revalidatePath("/cashier/reconcile");
  return res;
}
