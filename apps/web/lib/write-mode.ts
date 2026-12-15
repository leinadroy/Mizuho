import "server-only";
import { apiFetch, runAction } from "@/lib/api";

/** Mode tombol tulis ke database lama: `off` (saklar server mati), `no-access` (role hanya lihat), `on`. */
export type WriteMode = "off" | "no-access" | "on";

/** Baca saklar fitur dari endpoint write-status API, lalu cek hak ubah role. */
export async function writeMode(statusPath: string, canEdit: boolean): Promise<WriteMode> {
  const res = await runAction(() => apiFetch<{ enabled: boolean }>(statusPath));
  if (!res.ok || !res.data?.enabled) return "off";
  return canEdit ? "on" : "no-access";
}
