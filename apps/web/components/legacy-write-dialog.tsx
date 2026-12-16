"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Info, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { ActionResult } from "@/lib/api";

type Mode = "off" | "no-access" | "on";

/**
 * Dialog untuk satu aksi yang menulis ke database lama. `off`: saklar server mati → hanya penjelasan; `no-access`:
 * role hanya boleh melihat; `on`: isi form (children), lalu `onSubmit`.
 */
export function LegacyWriteDialog({
  mode, menu, trigger, title, description, warning, submitLabel, canSubmit = true, onOpen, onSubmit, success, variant = "outline", destructive, wide,
  children,
}: {
  mode: Mode; menu: string; trigger: React.ReactNode; title: string; description?: React.ReactNode; warning?: string;
  submitLabel: string; canSubmit?: boolean; onOpen?: () => void; onSubmit: () => Promise<ActionResult<unknown>>; success: string;
  variant?: "outline" | "default" | "destructive"; destructive?: boolean; wide?: boolean; children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const info = mode !== "on";

  const submit = () => start(async () => {
    const res = await onSubmit();
    if (!res.ok) return void toast.error(res.error);
    toast.success(success);
    setOpen(false);
    router.refresh();
  });

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) onOpen?.(); }}>
      <DialogTrigger render={<Button size="sm" variant={variant} />}>{trigger}</DialogTrigger>
      <DialogContent className={wide && !info ? "sm:max-w-3xl" : undefined}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {info ? <Info className="size-5 text-primary" /> : <TriangleAlert className="size-5 text-amber-600" />}
            {mode === "off" ? `${menu} belum diaktifkan` : mode === "no-access" ? "Tidak punya hak ubah" : title}
          </DialogTitle>
          <DialogDescription>
            {mode === "off"
              ? "Data tidak diubah. Untuk sementara, aksi ini dilakukan di aplikasi lama; hasilnya akan tampil di sini."
              : mode === "no-access"
                ? `Role Anda hanya boleh melihat menu ${menu}. Minta admin memberi hak ubah di Security → Hak Akses Role.`
                : description}
          </DialogDescription>
        </DialogHeader>
        {!info && (
          <div className="space-y-4">
            {children}
            {warning && (
              <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">{warning}</p>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>{info ? "Tutup" : "Batal"}</Button>
          {!info && (
            <Button variant={destructive ? "destructive" : "default"} onClick={submit} disabled={pending || !canSubmit}>
              {pending ? "Menyimpan…" : submitLabel}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
