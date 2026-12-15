"use server";

import { revalidatePath } from "next/cache";
import type { ArhProfile } from "@mizuho/shared";
import { apiFetch, runAction } from "@/lib/api";
import type { ArhProfileValues } from "./schema";

/** Simpan data karyawan ARH (menulis ke database lama; ditolak API bila fitur `arh` belum aktif). */
export async function saveArhProfile(nik: string, values: ArhProfileValues) {
  const res = await runAction(() =>
    apiFetch<ArhProfile>(`/administrator/arh/${encodeURIComponent(nik)}/profile`, { method: "PUT", json: values }),
  );
  if (res.ok) revalidatePath("/administrator/arh", "layout");
  return res;
}
