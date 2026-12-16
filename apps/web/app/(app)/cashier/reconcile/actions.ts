"use server";

import { revalidatePath } from "next/cache";
import type { ReconcileLkh } from "@mizuho/shared";
import { apiFetch, runAction } from "@/lib/api";

/** Kwitansi satu LKH + sesi kasir user untuk dialog rekon. */
export async function loadReconcileLkh(lkhNo: string) {
  return runAction(() => apiFetch<ReconcileLkh>(`/cashier/reconcile/lkh/${encodeURIComponent(lkhNo)}`));
}

/** Rekon satu LKH sekaligus (fitur tulis `reconcile`). */
export async function reconcileLkh(lkhNo: string, items: { contractNo: string; corrAmount: number; note: string }[]) {
  const res = await runAction(() =>
    apiFetch<{ cashierNo: string; receipts: number }>("/cashier/reconcile", { method: "POST", json: { lkhNo, items } }));
  if (res.ok) revalidatePath("/cashier/reconcile");
  return res;
}

/** Tukar Cash/Bank satu kwitansi (fitur tulis `reconcile`). */
export async function toggleCashBank(lkhNo: string, contractNo: string) {
  const res = await runAction(() => apiFetch<{ cashBank: string }>(
    `/cashier/reconcile/lkh/${encodeURIComponent(lkhNo)}/contracts/${encodeURIComponent(contractNo)}/cash-bank`, { method: "POST" }));
  if (res.ok) revalidatePath("/cashier/reconcile");
  return res;
}
