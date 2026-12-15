"use server";

import { revalidatePath } from "next/cache";
import type { EmployeeOption, LegacyUserCreate, LegacyUserInput, LegacyUserProfile } from "@mizuho/shared";
import { apiFetch, runAction } from "@/lib/api";

const done = <T,>(res: T) => { revalidatePath("/administrator/users", "layout"); return res; };

/** Karyawan tanpa user, dicari berdasarkan NIK/nama (maks. 30). */
export async function searchEmployees(search: string) {
  return runAction(() => apiFetch<EmployeeOption[]>(`/administrator/employees?search=${encodeURIComponent(search)}`));
}

/** Tambah user aplikasi lama (INSERT ke mc_mst_users; fitur tulis `users`). */
export async function createLegacyUser(values: LegacyUserCreate) {
  const res = await runAction(() => apiFetch<LegacyUserProfile>("/administrator/users", { method: "POST", json: values }));
  return res.ok ? done(res) : res;
}

/** Ubah user aplikasi lama (UPDATE mc_mst_users; fitur tulis `users`). */
export async function updateLegacyUser(userId: string, values: LegacyUserInput) {
  const res = await runAction(() =>
    apiFetch<LegacyUserProfile>(`/administrator/users/${encodeURIComponent(userId)}`, { method: "PUT", json: values }));
  return res.ok ? done(res) : res;
}

/** Buka blokir salah login (failed_attempt = 0). */
export async function resetLegacyUserFailed(userId: string) {
  const res = await runAction(() =>
    apiFetch<LegacyUserProfile>(`/administrator/users/${encodeURIComponent(userId)}/reset-failed`, { method: "POST" }));
  return res.ok ? done(res) : res;
}
