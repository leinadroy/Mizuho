import "server-only";
import { pct, type CollectionMetrics, type FieldActivity, type SupervisorOptions } from "@mizuho/shared";
import { StatTile } from "@/components/dashboard/bullet-bars";
import { apiFetch, runAction } from "@/lib/api";
import { fmtDate, fmtMoney } from "@/lib/format";

type SP = Record<string, string | string[] | undefined>;

/** Data dashboard + pilihan filter (cabang/kolektor); error koneksi jadi pesan di halaman. */
export async function loadDashboard<T>(path: string, sp: SP, keys: string[]) {
  const qs = new URLSearchParams();
  for (const k of keys) {
    const v = sp[k];
    if (typeof v === "string" && v) qs.set(k, v);
  }
  const [options, data] = await Promise.all([
    runAction(() => apiFetch<SupervisorOptions>("/supervisor/options")),
    runAction(() => apiFetch<T>(`${path}${qs.size ? `?${qs}` : ""}`)),
  ]);
  return {
    data: data.ok ? data.data! : null,
    error: !data.ok ? data.error : !options.ok ? options.error : undefined,
    options: options.ok ? options.data! : { branches: [], collectors: [] },
    param: (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : ""),
  };
}

/** Pilihan "Tampilkan": kosong = nominal (bawaan, jadi label "semua" filter), `assignment` = jumlah kontrak. */
export const BY_ITEMS = [{ value: "assignment", label: "Penugasan (kontrak vs dikunjungi)" }];

export const fmtCount = (n: number) => n.toLocaleString("id-ID");

export function rangeLabel(from: string, to: string) {
  return from === to ? fmtDate(from) : `${fmtDate(from)} – ${fmtDate(to)}`;
}

/** Empat angka utama target vs realisasi. */
export function MetricTiles({ m }: { m: CollectionMetrics }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatTile label="Kontrak ditugaskan" value={fmtCount(m.assigned)} />
      <StatTile label="Kontrak dikunjungi" value={fmtCount(m.visited)} of={{ total: fmtCount(m.assigned), pct: pct(m.visited, m.assigned) }} />
      <StatTile label="Target (AMBC)" value={fmtMoney(m.targetAmount)} />
      <StatTile label="Tertagih" value={fmtMoney(m.collected)} of={{ total: fmtMoney(m.targetAmount), pct: pct(m.collected, m.targetAmount) }} hint={`${fmtCount(m.paidContracts)} kontrak membayar`} />
    </div>
  );
}

export function Section({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="rounded-lg border bg-card p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        {aside && <div className="text-xs text-muted-foreground">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

/** Pasangan penugasan → hasil yang ditampilkan sebagai Activity Performance. */
export function activityBars(t: FieldActivity) {
  return [
    { id: "coll", label: "Collection", sub: "kunjungan", actual: t.collectionVisited, target: t.collectionAssigned },
    { id: "letter", label: "Letter Delivery", sub: "surat peringatan", actual: t.letterDelivered, target: t.letterAssigned },
    { id: "cc", label: "Copy Contract", sub: "CC diantar", actual: t.ccDelivered, target: t.ccAssigned },
    { id: "skt", label: "Repossess Unit", sub: "unit ditarik dari SKT aktif", actual: t.repossessed, target: t.sktAssigned },
  ];
}

