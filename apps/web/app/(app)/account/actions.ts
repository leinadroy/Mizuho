"use server";

import { apiFetch, runAction } from "@/lib/api";
import { passwordSchema, type PasswordValues } from "./schema";

export async function changePassword(values: PasswordValues) {
  const parsed = passwordSchema.safeParse(values);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0].message };
  return runAction(() => apiFetch("/auth/change-password", { method: "POST", json: { current: parsed.data.current, password: parsed.data.password } }));
}
