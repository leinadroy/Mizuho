import { pct, type CollectionMetrics } from "@mizuho/shared";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fmtMoney } from "@/lib/format";

const p = (a: number, b: number) => {
  const v = pct(a, b);
  return v === null ? "–" : `${v.toLocaleString("id-ID")}%`;
};

/** Tabel angka lengkap di bawah grafik (juga tampilan data untuk pembaca layar). */
export function MetricTable<T extends CollectionMetrics>({ rows, total, head, cells }: {
  rows: (T & { key: string })[];
  total: CollectionMetrics;
  head: string[];
  cells: (r: T) => React.ReactNode[];
}) {
  const nums = (m: CollectionMetrics) => [
    m.assigned.toLocaleString("id-ID"), m.visited.toLocaleString("id-ID"), p(m.visited, m.assigned),
    fmtMoney(m.targetAmount), fmtMoney(m.collected), p(m.collected, m.targetAmount),
  ];
  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            {head.map((h) => <TableHead key={h}>{h}</TableHead>)}
            {["Ditugaskan", "Dikunjungi", "% Kunjungan", "Target (AMBC)", "Tertagih", "% Tertagih"].map((h) => (
              <TableHead key={h} className="text-right">{h}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length ? rows.map((r) => (
            <TableRow key={r.key}>
              {cells(r).map((c, i) => <TableCell key={i}>{c}</TableCell>)}
              {nums(r).map((v, i) => <TableCell key={i} className="text-right tabular-nums">{v}</TableCell>)}
            </TableRow>
          )) : (
            <TableRow><TableCell colSpan={head.length + 6} className="h-20 text-center text-muted-foreground">Tidak ada data.</TableCell></TableRow>
          )}
        </TableBody>
        {rows.length > 1 && (
          <TableFooter>
            <TableRow>
              <TableCell colSpan={head.length} className="font-medium">Total</TableCell>
              {nums(total).map((v, i) => <TableCell key={i} className="text-right font-medium tabular-nums">{v}</TableCell>)}
            </TableRow>
          </TableFooter>
        )}
      </Table>
    </div>
  );
}
