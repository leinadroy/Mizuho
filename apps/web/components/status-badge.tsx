import { cn } from "@/lib/utils";

const TONE = {
  green: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
  amber: "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/20",
  red: "bg-destructive/10 text-destructive border-destructive/20",
  blue: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20",
  gray: "bg-muted text-muted-foreground border-border",
} as const;

export type Tone = keyof typeof TONE;

/** Label status berwarna (hijau = selesai/disetujui, kuning = menunggu, merah = gagal/batal). */
export function StatusBadge({ tone = "gray", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium", TONE[tone], className)}>
      {children}
    </span>
  );
}
