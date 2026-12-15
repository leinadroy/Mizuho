"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock, LockOpen, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import type { WriteSwitchRow } from "@mizuho/shared";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { fmtLocal } from "@/lib/format";
import { setWriteSwitch } from "./actions";

/** Satu saklar approve: status, efeknya, dan tombol Buka (dengan konfirmasi) / Kunci. */
export function SwitchCard({ s, canEdit }: { s: WriteSwitchRow; canEdit: boolean }) {
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  const apply = (isOpen: boolean) => start(async () => {
    const res = await setWriteSwitch(s.feature, isOpen);
    if (!res.ok) return void toast.error(res.error);
    toast.success(`${s.label} ${isOpen ? "dibuka" : "dikunci"}.`);
    setConfirm(false);
    router.refresh();
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {s.isOpen ? <LockOpen className="size-5 text-amber-600" /> : <Lock className="size-5 text-muted-foreground" />}
          {s.label}
          <StatusBadge tone={s.isOpen ? "amber" : "gray"}>{s.isOpen ? "Terbuka" : "Terkunci"}</StatusBadge>
        </CardTitle>
        <CardDescription>{s.effect}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {s.updatedAt ? `Terakhir diubah ${fmtLocal(s.updatedAt)} oleh ${s.updatedBy ?? "-"}` : "Belum pernah diubah (bawaan: terkunci)."}
        </p>
        {canEdit && (s.isOpen ? (
          <Button size="sm" variant="outline" disabled={pending} onClick={() => apply(false)}><Lock /> Kunci</Button>
        ) : (
          <Button size="sm" variant="destructive" disabled={pending} onClick={() => setConfirm(true)}><LockOpen /> Buka</Button>
        ))}
      </CardContent>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><TriangleAlert className="size-5 text-amber-600" /> Buka {s.label}?</DialogTitle>
            <DialogDescription>
              Setelah dibuka, user dengan hak ubah menu {s.label} bisa menekan Approve, dan datanya langsung ditulis ke database
              aplikasi lama (production): {s.effect}
            </DialogDescription>
          </DialogHeader>
          <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
            Aturan approve disusun dari data lama, belum dikonfirmasi vendor. Kunci lagi kapan saja dengan tombol Kunci.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(false)} disabled={pending}>Batal</Button>
            <Button variant="destructive" onClick={() => apply(true)} disabled={pending}>{pending ? "Menyimpan…" : `Ya, buka ${s.label}`}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
