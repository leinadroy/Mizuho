"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { toast } from "sonner";
import type { ArhCandidate } from "@mizuho/shared";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { saveArhCollectors } from "./actions";

/** Kolektor (CRC) yang sekarang di bawah satu ARH; hilangkan centang untuk melepasnya. */
export function CollectorPicker({ arhNik, candidates, canSave }: { arhNik: string; candidates: ArhCandidate[]; canSave: boolean }) {
  const initial = useMemo(() => new Set(candidates.filter((c) => c.arhNik === arhNik).map((c) => c.nik)), [candidates, arhNik]);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(initial));
  const [q, setQ] = useState("");
  const [onlyPicked, setOnlyPicked] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  const needle = q.trim().toLowerCase();
  const shown = candidates.filter((c) =>
    (!onlyPicked || picked.has(c.nik))
    && (!needle || [c.nik, c.name, c.branchName].some((v) => v?.toLowerCase().includes(needle))));
  const removed = [...initial].filter((n) => !picked.has(n));
  const changed = removed.length > 0;

  const toggle = (nik: string, on: boolean) => setPicked((s) => {
    const next = new Set(s);
    if (on) next.add(nik); else next.delete(nik);
    return next;
  });

  const save = () => start(async () => {
    const res = await saveArhCollectors(arhNik, [...picked]);
    if (!res.ok) return void toast.error(res.error);
    toast.success(`Disimpan: ${res.data!.removed} kolektor dilepas dari ARH ini.`);
    router.push(`/administrator/arh/${encodeURIComponent(arhNik)}`);
    router.refresh();
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari Employee NIK / Employee Name / cabang…" className="pl-8" />
        </div>
        <label className="inline-flex items-center gap-2 text-sm">
          <Checkbox checked={onlyPicked} onCheckedChange={(v) => setOnlyPicked(!!v)} /> Hanya yang dipilih
        </label>
        <span className="text-sm text-muted-foreground">{picked.size} dari {candidates.length} kolektor tetap di ARH ini</span>
      </div>

      <div className="max-h-[60vh] overflow-auto rounded-lg border">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-background">
            <TableRow>
              <TableHead className="w-10"><span className="sr-only">Pilih</span></TableHead>
              <TableHead>Employee NIK</TableHead>
              <TableHead>Employee Name</TableHead>
              <TableHead>Branch</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.length ? shown.map((c) => {
              const on = picked.has(c.nik);
              return (
                <TableRow key={c.nik} data-state={on ? "selected" : undefined} className={canSave ? "cursor-pointer" : undefined}
                  onClick={() => canSave && toggle(c.nik, !on)}>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Checkbox checked={on} onCheckedChange={(v) => toggle(c.nik, !!v)} disabled={!canSave} aria-label={`Pilih ${c.name ?? c.nik}`} />
                  </TableCell>
                  <TableCell className="font-medium">{c.nik}</TableCell>
                  <TableCell>{c.name ?? "—"}</TableCell>
                  <TableCell>{c.branchName ?? "-"}</TableCell>
                  <TableCell>{c.active ? <StatusBadge tone="green">Aktif</StatusBadge> : <StatusBadge>Nonaktif</StatusBadge>}</TableCell>
                </TableRow>
              );
            }) : (
              <TableRow><TableCell colSpan={5} className="h-20 text-center text-muted-foreground">{candidates.length ? "Tidak ada kolektor yang cocok." : "Belum ada kolektor di bawah ARH ini."}</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={save} disabled={!canSave || !changed || pending}>{pending ? "Menyimpan…" : "Simpan"}</Button>
        <Button variant="outline" onClick={() => router.back()} disabled={pending}>Batal</Button>
        {changed && (
          <span className="text-sm text-muted-foreground">
            {removed.length} kolektor akan dilepas dari ARH ini.
          </span>
        )}
      </div>
    </div>
  );
}
