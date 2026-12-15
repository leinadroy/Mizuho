import "server-only";
import { apiFetch, runAction } from "@/lib/api";
import type { ApproveMode } from "./approve-button";

/** Mode tombol Approve: saklar server dulu (LEGACY_WRITE_ENABLED), lalu hak ubah role. */
export async function approveMode(canEdit: boolean): Promise<ApproveMode> {
  const res = await runAction(() => apiFetch<{ enabled: boolean }>("/supervisor/write-status"));
  if (!res.ok || !res.data?.enabled) return "off";
  return canEdit ? "on" : "no-access";
}
