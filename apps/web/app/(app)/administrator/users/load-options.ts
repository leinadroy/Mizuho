import type { AdministratorOptions, SupervisorOption } from "@mizuho/shared";
import { apiFetch, runAction } from "@/lib/api";

/** Pilihan form user: role, cabang, atasan, dan saklar tulis fitur `users`. */
export async function loadUserFormOptions() {
  const [opts, spv, write] = await Promise.all([
    runAction(() => apiFetch<AdministratorOptions>("/administrator/options")),
    runAction(() => apiFetch<SupervisorOption[]>("/administrator/supervisors")),
    runAction(() => apiFetch<{ enabled: boolean }>("/administrator/users-write-status")),
  ]);
  if (!opts.ok) return { error: opts.error } as const;
  if (!spv.ok) return { error: spv.error } as const;
  return {
    options: { roles: opts.data!.roles, branches: opts.data!.branches, supervisors: spv.data! },
    writeEnabled: write.ok && write.data!.enabled,
  } as const;
}
