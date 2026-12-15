import "server-only";
import { apiFetch, runAction } from "@/lib/api";
import type { ApproveMode } from "./approve-lkh/approve-button";

/** Mode tombol Approve CC/SKT: saklar server (fitur approve-cc / approve-skt) dulu, lalu hak ubah role. */
export async function approveDocMode(kind: "cc" | "skt", canEdit: boolean): Promise<ApproveMode> {
  const res = await runAction(() => apiFetch<{ enabled: boolean }>(`/supervisor/${kind}/write-status`));
  if (!res.ok || !res.data?.enabled) return "off";
  return canEdit ? "on" : "no-access";
}
