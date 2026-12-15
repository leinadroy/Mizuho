"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { checkSettingValue, type MobileSetting, type SettingInfo } from "@mizuho/shared";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveSetting } from "./actions";

/** Tombol Ubah + dialog untuk satu parameter HP. Flag/disabled jadi centang; lainnya kotak isian. */
export function SettingEdit({ s, info }: { s: MobileSetting; info: SettingInfo }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const init = { value1: s.value1?.trim() ?? "", value2: s.value2?.trim() ?? "", value3: s.value3?.trim() ?? "" };
  const [v, setV] = useState(init);
  const isFlag = info.kind === "flag" || info.kind === "disabled";
  const error = checkSettingValue(info.kind, v.value1);
  const changed = v.value1 !== init.value1 || v.value2 !== init.value2 || v.value3 !== init.value3;
  const long = info.kind === "text" && (init.value1.length > 60 || init.value1.includes("\\n"));

  const save = () => start(async () => {
    const res = await saveSetting(s.key, v);
    if (!res.ok) return void toast.error(res.error);
    toast.success(`${info.label} disimpan.`);
    setOpen(false);
    router.refresh();
  });

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setV(init); }}>
      <DialogTrigger render={<Button variant="ghost" size="sm" aria-label={`Ubah ${info.label}`} />}>
        <Pencil /> Ubah
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{info.label}</DialogTitle>
          <DialogDescription className="font-mono text-xs">{s.key}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {isFlag ? (
            <Field orientation="horizontal">
              <Checkbox id="v1" checked={info.kind === "flag" ? v.value1 === "1" : v.value1 !== "1"}
                onCheckedChange={(c) => setV({ ...v, value1: (info.kind === "flag" ? !!c : !c) ? "1" : "0" })} />
              <FieldLabel htmlFor="v1">{info.kind === "flag" ? "Ya / aktif" : "Fitur aktif"}</FieldLabel>
            </Field>
          ) : (
            <Field data-invalid={!!error}>
              <FieldLabel htmlFor="v1">Nilai{info.unit ? ` (${info.unit})` : ""}</FieldLabel>
              {long
                ? <Textarea id="v1" rows={4} value={v.value1} onChange={(e) => setV({ ...v, value1: e.target.value })} />
                : <Input id="v1" value={v.value1} inputMode={info.kind === "number" ? "decimal" : undefined} aria-invalid={!!error}
                  onChange={(e) => setV({ ...v, value1: e.target.value })} />}
              {info.hint && <FieldDescription>{info.hint}</FieldDescription>}
              {error && <FieldError>{error}</FieldError>}
            </Field>
          )}
          {(init.value2 || init.value3) && (
            <>
              <Field>
                <FieldLabel htmlFor="v2">Nilai 2</FieldLabel>
                <Input id="v2" value={v.value2} onChange={(e) => setV({ ...v, value2: e.target.value })} />
              </Field>
              <Field>
                <FieldLabel htmlFor="v3">Nilai 3</FieldLabel>
                <Input id="v3" value={v.value3} onChange={(e) => setV({ ...v, value3: e.target.value })} />
              </Field>
            </>
          )}
          <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
            Simpan langsung mengubah parameter di aplikasi lama dan berlaku untuk semua HP kolektor.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>Batal</Button>
          <Button onClick={save} disabled={pending || !changed || !!error}>{pending ? "Menyimpan…" : "Simpan"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
