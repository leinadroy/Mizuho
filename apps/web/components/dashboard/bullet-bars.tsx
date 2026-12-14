"use client";

import { useState } from "react";
import { fmtMoney } from "@/lib/format";

export interface BulletRow {
  id: string;
  label: string;
  sub?: string | null;
  actual: number;
  target: number;
}

const pctOf = (a: number, t: number) => (t > 0 ? (a / t) * 100 : null);
const fmtPct = (p: number | null) => (p === null ? "–" : `${p.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`);

/**
 * Bullet bar horizontal: lintasan abu-abu = target, batang biru = realisasi (satu warna, tidak bergantung warna untuk
 * dibaca: angka dan persentase selalu tertulis). Skala sama untuk semua baris (target terbesar = lebar penuh).
 * Hover/fokus menampilkan angka lengkap.
 */
const FORMATS = { money: fmtMoney, count: (n: number) => n.toLocaleString("id-ID") };

export function BulletBars({ rows, format: kind, actualLabel, targetLabel, empty = "Tidak ada data." }: {
  rows: BulletRow[];
  /** Nama format angka (fungsi tidak bisa dikirim dari server component). */
  format: keyof typeof FORMATS;
  actualLabel: string;
  targetLabel: string;
  empty?: string;
}) {
  const [active, setActive] = useState<string | null>(null);
  const format = FORMATS[kind];
  if (!rows.length) return <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>;
  const max = Math.max(...rows.map((r) => Math.max(r.target, r.actual)), 1);

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-4 text-xs text-muted-foreground" aria-hidden>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-[#257de0] dark:bg-[#338ced]" />{actualLabel}</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-[#e7e7e7] dark:bg-[#303030]" />{targetLabel}</span>
      </div>
      <ul className="space-y-2.5">
        {rows.map((r) => {
          const p = pctOf(r.actual, r.target);
          const open = active === r.id;
          return (
            <li
              key={r.id}
              tabIndex={0}
              onMouseEnter={() => setActive(r.id)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(r.id)}
              onBlur={() => setActive(null)}
              aria-label={`${r.label}: ${actualLabel} ${format(r.actual)} dari ${targetLabel} ${format(r.target)} (${fmtPct(p)})`}
              className="relative grid grid-cols-[minmax(7rem,11rem)_1fr_auto] items-center gap-3 rounded-md px-1 py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring hover:bg-muted/40"
            >
              <div className="min-w-0 text-sm leading-tight">
                <div className="truncate font-medium">{r.label}</div>
                {r.sub && <div className="truncate text-xs text-muted-foreground">{r.sub}</div>}
              </div>
              <div className="relative h-3">
                <div className="absolute inset-y-0 left-0 rounded-r-[4px] bg-[#e7e7e7] dark:bg-[#303030]" style={{ width: `${(r.target / max) * 100}%` }} />
                <div
                  className="absolute inset-y-[2px] left-0 rounded-r-[4px] bg-[#257de0] dark:bg-[#338ced]"
                  style={{ width: `${(r.actual / max) * 100}%`, minWidth: r.actual > 0 ? 2 : 0 }}
                />
              </div>
              <div className="w-14 text-right text-sm font-medium tabular-nums">{fmtPct(p)}</div>
              {open && (
                <div role="tooltip" className="pointer-events-none absolute left-1/3 top-full z-10 mt-1 rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
                  <div className="mb-1 font-medium">{r.label}</div>
                  <div className="grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5 tabular-nums">
                    <span className="text-muted-foreground">{actualLabel}</span><span className="text-right">{format(r.actual)}</span>
                    <span className="text-muted-foreground">{targetLabel}</span><span className="text-right">{format(r.target)}</span>
                    <span className="text-muted-foreground">Pencapaian</span><span className="text-right">{fmtPct(p)}</span>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Angka utama dengan keterangan; `of` menampilkan "x dari y (z%)". */
export function StatTile({ label, value, of, hint }: { label: string; value: string; of?: { total: string; pct: number | null }; hint?: string }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
      {of && <p className="text-xs text-muted-foreground">dari {of.total} · {fmtPct(of.pct)}</p>}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
