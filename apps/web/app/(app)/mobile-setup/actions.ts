"use server";

import { revalidatePath } from "next/cache";
import type { MobileSetting, MobileSettingInput } from "@mizuho/shared";
import { apiFetch, runAction } from "@/lib/api";

/** Simpan nilai satu parameter HP (menulis ke database lama; ditolak API bila fitur `mobile-setup` belum aktif). */
export async function saveSetting(key: string, values: MobileSettingInput) {
  const res = await runAction(() =>
    apiFetch<MobileSetting>(`/mobile-setup/${encodeURIComponent(key)}`, { method: "PUT", json: values }),
  );
  if (res.ok) revalidatePath("/mobile-setup");
  return res;
}
