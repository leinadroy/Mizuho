"use server";

import { revalidatePath } from "next/cache";
import type { LkhComment } from "@mizuho/shared";
import { apiFetch, runAction } from "@/lib/api";

const path = (lkhNo: string, contractNo: string) =>
  `/supervisor/lkh/${encodeURIComponent(lkhNo)}/contracts/${encodeURIComponent(contractNo)}/comment`;

/** Kronologi, komentar Supervisor dan SP satu kontrak LKH. */
export async function loadLkhComment(lkhNo: string, contractNo: string) {
  return runAction(() => apiFetch<LkhComment>(path(lkhNo, contractNo)));
}

/** Simpan komentar Supervisor (+ remarks SP/SPK), fitur tulis `lkh-comment`. */
export async function saveLkhComment(lkhNo: string, contractNo: string, body: { spvComment: string; spRemarks?: string; spkRemarks?: string }) {
  const res = await runAction(() => apiFetch(path(lkhNo, contractNo), { method: "PUT", json: body }));
  if (res.ok) revalidatePath(`/supervisor/approve-lkh/${encodeURIComponent(lkhNo)}`);
  return res;
}
