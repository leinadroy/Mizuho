import type { Metadata } from "next";
import { SETTING_GROUPS, settingInfo, type MobileSetting, type SettingInfo, isEditableSettingKey } from "@mizuho/shared";
import { Forbidden, PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { apiFetch, runAction } from "@/lib/api";
import { fmtDate, fmtMoney } from "@/lib/format";
import { LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { getAccess } from "@/lib/session";
import { SettingEdit } from "./setting-edit";

const TITLE = "Mobile Setup";
export const metadata: Metadata = { title: TITLE };

function Value({ s, info }: { s: MobileSetting; info: SettingInfo }) {
  if (s.masked) return <span className="text-muted-foreground">•••••• <span className="text-xs">(disembunyikan)</span></span>;
  const v = s.value1?.trim() ?? "";
  if (info.kind === "flag") return <StatusBadge tone={v === "1" ? "green" : "gray"}>{v === "1" ? "Ya" : "Tidak"}</StatusBadge>;
  if (info.kind === "disabled") return <StatusBadge tone={v === "1" ? "gray" : "green"}>{v === "1" ? "Dimatikan" : "Aktif"}</StatusBadge>;
  if (!v && !s.value2 && !s.value3) return <span className="text-muted-foreground">–</span>;
  if (info.kind === "number" && /^-?\d+(\.\d+)?$/.test(v)) {
    return <span className="tabular-nums">{info.unit === "Rp" ? fmtMoney(Number(v)) : `${Number(v).toLocaleString("id-ID")} ${info.unit ?? ""}`}</span>;
  }
  if (info.kind === "time" && /^\d{4}$/.test(v)) return <span className="tabular-nums">{v.slice(0, 2)}:{v.slice(2)}</span>;
  const extra = [s.value2, s.value3].filter((x): x is string => !!x?.trim());
  return (
    <div className="space-y-0.5 [overflow-wrap:anywhere]">
      <div className={info.kind === "version" ? "font-medium tabular-nums" : "whitespace-pre-line"}>{v.replaceAll("\\n", "\n") || "–"}</div>
      {extra.map((x, i) => <div key={i} className="text-xs text-muted-foreground">{x}</div>)}
    </div>
  );
}

/** Parameter aplikasi HP (dbo.mc_mst_mobile_setup), dikelompokkan per topik. Bisa diubah (kecuali nilai rahasia). */
export default async function MobileSetupPage() {
  const { view, edit } = await getAccess("mobile-setup");
  if (!view) return <><PageHeader title={TITLE} /><Forbidden /></>;
  const [res, write] = await Promise.all([
    runAction(() => apiFetch<MobileSetting[]>("/mobile-setup")),
    runAction(() => apiFetch<{ enabled: boolean }>("/mobile-setup/write-status")),
  ]);
  const canEdit = edit && write.ok && write.data!.enabled;
  const rows = res.ok ? res.data! : [];
  const groups = SETTING_GROUPS.map((g) => ({ g, items: rows.map((s) => ({ s, info: settingInfo(s.key) })).filter((x) => x.info.group === g) }))
    .filter((x) => x.items.length);

  return (
    <div className="space-y-4">
      <PageHeader title={TITLE} description="Parameter yang dipakai aplikasi HP kolektor, supervisor, dan Matel: keamanan login, kwitansi, kunjungan, fitur, versi, dan tautan." />
      {!canEdit && (
        <ReadOnlyNote>
          {edit ? "Ubah parameter belum diaktifkan di server (LEGACY_WRITE_ENABLED, fitur \"mobile-setup\")." : "Role Anda hanya boleh melihat."}{" "}
          Nilai rahasia (password, token) tidak diambil dari database.
        </ReadOnlyNote>
      )}
      <LoadError message={res.ok ? undefined : res.error} />
      {groups.map(({ g, items }) => (
        <section key={g} className="rounded-lg border bg-card">
          <h2 className="border-b px-4 py-2.5 text-sm font-semibold">{g}</h2>
          <dl className="divide-y">
            {items.map(({ s, info }) => (
              <div key={s.key} className={`grid gap-1 px-4 py-2.5 text-sm sm:gap-4 ${canEdit ? "sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto]" : "sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"}`}>
                <dt>
                  <div>{info.label}</div>
                  <div className="font-mono text-[11px] text-muted-foreground">{s.key}</div>
                  {info.hint && <div className="text-xs text-muted-foreground">{info.hint}</div>}
                </dt>
                <dd>
                  <Value s={s} info={info} />
                  {(s.effectiveAt || s.updatedAt) && (
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {s.effectiveAt && <>Berlaku {fmtDate(s.effectiveAt)}</>}
                      {s.effectiveAt && s.updatedAt && " · "}
                      {s.updatedAt && <>Diubah {fmtDate(s.updatedAt)}</>}
                    </div>
                  )}
                </dd>
                {canEdit && <div className="sm:text-right">{isEditableSettingKey(s.key) ? <SettingEdit s={s} info={info} /> : <span className="text-xs text-muted-foreground">Tidak bisa diubah</span>}</div>}
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
