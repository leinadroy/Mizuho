"use server";

import { revalidatePath } from "next/cache";
import type { ArhSaveResult } from "@mizuho/shared";
import { apiFetch, runAction } from "@/lib/api";

/** Simpan daftar kolektor ARH (menulis ke database lama; ditolak API bila fitur `arh` belum aktif). */
export async function saveArhCollectors(nik: string, collectorNiks: string[]) {
  const res = await runAction(() =>
    apiFetch<ArhSaveResult>(`/administrator/arh/${encodeURIComponent(nik)}/collectors`, { method: "PUT", json: { collectorNiks } }),
  );
  if (res.ok) revalidatePath("/administrator/arh", "layout");
  return res;
}
