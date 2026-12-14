import "server-only";
import type { AdministratorOptions, ListResponse, SupervisorOptions } from "@mizuho/shared";
import type { SearchSelectItem } from "@/components/ui/search-select";
import { apiFetch, runAction } from "@/lib/api";
import { listQuery } from "@/lib/list-params";

type SP = Record<string, string | string[] | undefined>;

/**
 * Data satu halaman dari database aplikasi lama: pilihan filter + list dari API.
 * Error (mis. database lama tidak bisa dihubungi) jadi pesan di halaman, bukan crash.
 */
async function loadWith<T, O>(optionsPath: string, empty: O, apiPath: string, sp: SP, keys: string[], defaults: { pageSize?: number }) {
  const { page, pageSize, qs } = listQuery(sp, { ...defaults, keys });
  const [options, list] = await Promise.all([
    runAction(() => apiFetch<O>(optionsPath)),
    runAction(() => apiFetch<ListResponse<T>>(`${apiPath}?${qs}`)),
  ]);
  const opts = options.ok ? options.data! : empty;
  const error = !list.ok ? list.error : !options.ok ? options.error : undefined;
  const result = list.ok ? list.data! : { data: [], total: 0, page, pageSize };
  return { page, pageSize, result, error, options: opts, param: (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "") };
}

/** Halaman Supervisor (pilihan filter: cabang & kolektor). */
export function loadList<T>(apiPath: string, sp: SP, keys: string[], defaults: { pageSize?: number } = {}) {
  return loadWith<T, SupervisorOptions>("/supervisor/options", { branches: [], collectors: [] }, apiPath, sp, keys, defaults);
}

/** Halaman Administrator (pilihan filter: role & cabang). */
export function loadAdminList<T>(apiPath: string, sp: SP, keys: string[], defaults: { pageSize?: number } = {}) {
  return loadWith<T, AdministratorOptions>("/administrator/options", { roles: [], branches: [] }, apiPath, sp, keys, defaults);
}

export function branchItems(o: { branches: { id: string; name: string }[] }): SearchSelectItem[] {
  return o.branches.map((b) => ({ value: b.id, label: b.name }));
}

/** Kolektor, dibatasi ke cabang terpilih bila ada. */
export function collectorItems(o: SupervisorOptions, branch?: string): SearchSelectItem[] {
  return o.collectors
    .filter((c) => !branch || c.branchId === branch)
    .map((c) => ({ value: c.nik, label: `${c.name ?? c.nik} (${c.nik})` }));
}

export function itemsOf(labels: Record<string, string> | readonly string[]): SearchSelectItem[] {
  return Array.isArray(labels)
    ? labels.map((v) => ({ value: v, label: v }))
    : Object.entries(labels).map(([value, label]) => ({ value, label }));
}

/** Penanda bahwa halaman ini hanya membaca database aplikasi lama. */
export function ReadOnlyNote({ children }: { children?: React.ReactNode }) {
  return (
    <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
      Mode baca saja: data langsung dari database aplikasi lama.{" "}
      {children ?? "Approve / validasi masih dilakukan di aplikasi lama."}
    </p>
  );
}

export function LoadError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
      <p className="font-medium text-destructive">Data tidak bisa dimuat</p>
      <p className="mt-1 text-muted-foreground">{message}</p>
    </div>
  );
}
