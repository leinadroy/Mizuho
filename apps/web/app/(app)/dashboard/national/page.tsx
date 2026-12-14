import type { Metadata } from "next";
import type { NationalResult, NationalRow } from "@mizuho/shared";
import { BulletBars } from "@/components/dashboard/bullet-bars";
import { Forbidden, PageHeader } from "@/components/page-header";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UrlFilters, type UrlFilter } from "@/components/url-filters";
import { fmtDate, fmtMoney } from "@/lib/format";
import { LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { getAccess } from "@/lib/session";
import { activityBars, fmtCount, loadDashboard, Section } from "../_shared";

const TITLE = "National Monitoring";
export const metadata: Metadata = { title: TITLE };

function Cells({ r, bold }: { r: NationalRow; bold?: boolean }) {
  const c = `text-right tabular-nums ${bold ? "font-medium" : ""}`;
  return (
    <>
      <TableCell className={c}>{fmtCount(r.employees)}</TableCell>
      <TableCell className={c}>{fmtCount(r.inactive)}</TableCell>
      <TableCell className={c}>{r.collectionVisited}/{r.collectionAssigned}</TableCell>
      <TableCell className={c}>{r.letterDelivered}/{r.letterAssigned}</TableCell>
      <TableCell className={c}>{r.ccDelivered}/{r.ccAssigned}</TableCell>
      <TableCell className={c}>{r.repossessed}/{r.sktAssigned}</TableCell>
      <TableCell className={c}>{fmtMoney(r.installmentReceived)}</TableCell>
    </>
  );
}

/** National Collection Monitoring: rekap seluruh cabang per jabatan pada satu tanggal. */
export default async function NationalPage({ searchParams }: PageProps<"/dashboard/national">) {
  const { view } = await getAccess("dashboard-national");
  if (!view) return <><PageHeader title={TITLE} /><Forbidden /></>;
  const { data, error } = await loadDashboard<NationalResult>("/dashboard/national", await searchParams, ["dateFrom"]);
  const filters: UrlFilter[] = [{ type: "date", name: "dateFrom", label: "Tanggal" }];

  return (
    <div className="space-y-4">
      <PageHeader title={TITLE} description="Rekap nasional per jabatan: jumlah petugas, HP tidak aktif, dan hasil kerja. Tanpa tanggal: tanggal LKH terakhir yang ada datanya." />
      <ReadOnlyNote>HP tidak aktif = tidak ada aktivitas aplikasi HP sama sekali pada tanggal itu.</ReadOnlyNote>
      <UrlFilters filters={filters} />
      <LoadError message={error} />
      {data && (
        <>
          <Section title="Activity Performance nasional: hasil vs penugasan" aside={fmtDate(data.date)}>
            <BulletBars rows={activityBars(data.total)} format="count" actualLabel="Hasil" targetLabel="Penugasan" />
          </Section>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Jabatan</TableHead>
                  {["Petugas", "HP tidak aktif", "Kunjungan", "Surat", "CC", "Tarik unit", "Angsuran"].map((h) => (
                    <TableHead key={h} className="text-right">{h}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rows.map((r) => (
                  <TableRow key={r.jabatan}><TableCell>{r.jabatan}</TableCell><Cells r={r} /></TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow><TableCell className="font-medium">Total</TableCell><Cells r={data.total} bold /></TableRow>
              </TableFooter>
            </Table>
          </div>
          <p className="text-xs text-muted-foreground">Kunjungan, surat, CC, dan tarik unit ditulis sebagai hasil/penugasan.</p>
        </>
      )}
    </div>
  );
}
