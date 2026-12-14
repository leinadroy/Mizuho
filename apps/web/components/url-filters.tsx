"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Label } from "@/components/ui/label";
import { SearchSelect, type SearchSelectItem } from "@/components/ui/search-select";

export type UrlFilter =
  | { type: "select"; name: string; label: string; items: SearchSelectItem[]; allLabel?: string; resets?: string[] }
  | { type: "date"; name: string; label: string };

/**
 * Baris filter yang disimpan di URL (?branch=…&dateFrom=…), sehingga halaman server memuat ulang data dengan filter itu.
 * Setiap perubahan kembali ke halaman 1; `resets` mengosongkan filter turunan (mis. kolektor saat cabang diganti).
 */
export function UrlFilters({ filters }: { filters: UrlFilter[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    next.delete("page");
    startTransition(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  };

  const active = filters.some((f) => params.get(f.name));

  return (
    <div className={`flex flex-wrap items-end gap-3 rounded-lg border bg-muted/30 p-3 transition-opacity ${pending ? "opacity-60" : ""}`}>
      {filters.map((f) => (
        <div key={f.name} className="grid gap-1">
          <Label htmlFor={`f-${f.name}`} className="text-xs text-muted-foreground">{f.label}</Label>
          {f.type === "select" ? (
            <SearchSelect
              id={`f-${f.name}`}
              aria-label={f.label}
              items={[{ value: "", label: f.allLabel ?? "Semua" }, ...f.items]}
              value={params.get(f.name) ?? ""}
              onValueChange={(v) => update({ [f.name]: v, ...Object.fromEntries((f.resets ?? []).map((r) => [r, ""])) })}
              className="w-52"
            />
          ) : (
            <DateInput
              id={`f-${f.name}`}
              aria-label={f.label}
              value={params.get(f.name) ?? ""}
              onChange={(v) => update({ [f.name]: v })}
              className="w-40"
            />
          )}
        </div>
      ))}
      {active && (
        <Button variant="ghost" size="sm" onClick={() => update(Object.fromEntries(filters.map((f) => [f.name, ""])))}>
          <X /> Reset filter
        </Button>
      )}
    </div>
  );
}
