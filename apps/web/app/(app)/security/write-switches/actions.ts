"use server";

import { revalidatePath } from "next/cache";
import type { WriteSwitchFeature } from "@mizuho/shared";
import { apiFetch, runAction } from "@/lib/api";

/** Buka / kunci satu saklar approve. */
export async function setWriteSwitch(feature: WriteSwitchFeature, isOpen: boolean) {
  const res = await runAction(() => apiFetch(`/write-switches/${feature}`, { method: "PUT", json: { isOpen } }));
  if (res.ok) {
    revalidatePath("/security/write-switches");
    for (const p of ["approve-lkh", "approve-cc", "approve-skt"]) revalidatePath(`/supervisor/${p}`);
  }
  return res;
}
