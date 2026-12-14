import type { Metadata } from "next";
import { HP_STATUS_LABEL, type DailyMonitoringResult, type HpStatus } from "@mizuho/shared";
import { BulletBars } from "@/components/dashboard/bullet-bars";
import { Forbidden, PageHeader } from "@/components/page-header";
import { StatusBadge, type Tone } from "@/components/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UrlFilters, type UrlFilter } from "@/components/url-filters";
import { fmtDate, fmtMoney, fmtTime } from "@/lib/format";
import { branchItems, LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { getAccess } from "@/lib/session";
import { activityBars, fmtCount, loadDashboard, Section } from "../_shared";

const TITLE = "Daily Monitoring";
export const metadata: Metadata = { title: TITLE };

const TONE: Record<HpStatus, Tone> = { ACTIVE: "green", CLOSED: "blue", INACTIVE: "gray" };

const hm = (min: number) => (min > 0 ? `${Math.floor(min / 60)} j ${min % 60} m` : "–");

/** Collection Mobile Daily Monitoring: per petugas lapangan di satu cabang pada satu tanggal. */
export default async function DailyMonitoringPage({ searchParams }: PageProps<"/dashboard/daily-monitoring">) {
  const { view } = await getAccess("dashboard-daily-monitoring");
  if (!view) return <><PageHeader title={TITLE} /><Forbidden /></>;
  const { data, error, options } = await loadDashboard<DailyMonitoringResult>("/dashboard/daily-monitoring", await searchParams, ["branch", "dateFrom"]);
  const filters: UrlFilter[] = [
    { type: "select", name: "branch", label: "Cabang", items: branchItems(options), allLabel: "Semua cabang" },
    { type: "date", name: "dateFrom", label: "Tanggal" },
  ];
  const active = data?.rows.filter((r) => r.hpStatus !== "INACTIVE").length ?? 0;

  return (
    <div className="space-y-4">
      <PageHeader title={TITLE} description="Status HP, durasi aktif, penugasan, dan hasil kerja petugas lapangan pada satu hari. Tanpa tanggal: tanggal LKH terakhir yang ada datanya." />
      <ReadOnlyNote>Status HP dan durasi aktif dihitung dari log aktivitas aplikasi HP (login, ambil/kirim data, close batch).</ReadOnlyNote>
      <UrlFilters filters={filters} />
      <LoadError message={error} />
      {data && (
        <>
          <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
            <Section title="Activity Performance: hasil vs penugasan" aside={fmtDate(data.date)}>
              <BulletBars rows={activityBars(data.total)} format="count" actualLabel="Hasil" targetLabel="Penugasan" />
            </Section>
            <div className="grid grid-cols-2 gap-3 self-start lg:grid-cols-1">
              <div className="rounded-lg border bg-card p-3">
                <p className="text-xs text-muted-foreground">HP aktif hari itu</p>
                <p className="mt-1 text-xl font-semibold">{fmtCount(active)} <span className="text-sm font-normal text-muted-foreground">dari {fmtCount(data.rows.length)} petugas</span></p>
              </div>
              <div className="rounded-lg border bg-card p-3">
                <p className="text-xs text-muted-foreground">Angsuran diterima</p>
                <p className="mt-1 text-xl font-semibold">{fmtMoney(data.total.installmentReceived)}</p>
                <p className="text-xs text-muted-foreground">{fmtCount(data.total.installmentCount)} kwitansi</p>
              </div>
            </div>
          </div>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Petugas</TableHead>
                  <TableHead>Jabatan</TableHead>
                  <TableHead>Status HP</TableHead>
                  <TableHead>Aktivitas terakhir</TableHead>
                  <TableHead className="text-right">Durasi aktif</TableHead>
                  <TableHead className="text-right">Kunjungan</TableHead>
                  <TableHead className="text-right">Surat</TableHead>
                  <TableHead className="text-right">CC</TableHead>
                  <TableHead className="text-right">Tarik unit</TableHead>
                  <TableHead className="text-right">Angsuran</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rows.length ? data.rows.map((r) => (
                  <TableRow key={r.nik} className={r.hpStatus === "INACTIVE" ? "text-muted-foreground" : undefined}>
                    <TableCell><div className="leading-tight">{r.name ?? "—"}<div className="text-xs text-muted-foreground">{r.nik} · {r.branchName}</div></div></TableCell>
                    <TableCell>{r.jabatan}</TableCell>
                    <TableCell><StatusBadge tone={TONE[r.hpStatus]}>{HP_STATUS_LABEL[r.hpStatus]}</StatusBadge></TableCell>
                    <TableCell className="whitespace-nowrap">{r.lastActivity ? `${r.lastActivity} · ${fmtTime(r.lastActivityAt)}` : "–"}</TableCell>
                    <TableCell className="text-right tabular-nums">{hm(r.activeMinutes)}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.collectionVisited}/{r.collectionAssigned}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.letterDelivered}/{r.letterAssigned}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.ccDelivered}/{r.ccAssigned}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.repossessed}/{r.sktAssigned}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.installmentReceived ? fmtMoney(r.installmentReceived) : "–"}</TableCell>
                  </TableRow>
                )) : (
                  <TableRow><TableCell colSpan={10} className="h-20 text-center text-muted-foreground">Tidak ada petugas di cabang ini.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <p className="text-xs text-muted-foreground">Kolom kunjungan, surat, CC, dan tarik unit ditulis sebagai hasil/penugasan.</p>
        </>
      )}
    </div>
  );
}
