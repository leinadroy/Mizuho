"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Info, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogMedia, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/api";

/**
 * Tombol + konfirmasi untuk satu aksi tulis ke database lama tanpa isian. Mode seperti tombol Approve:
 * `off` (saklar terkunci) / `no-access` (role hanya lihat) → hanya penjelasan; `on` → konfirmasi lalu `onConfirm`.
 */
export function ConfirmWriteButton({ mode, menu, lockedWhere, trigger, title, text, confirmLabel, onConfirm, success, size = "sm", variant = "outline", destructive }: {
  mode: "off" | "no-access" | "on"; menu: string; lockedWhere: string; trigger: React.ReactNode; title: string; text: string;
  confirmLabel: string; onConfirm: () => Promise<ActionResult<unknown>>; success: string;
  size?: "sm" | "default"; variant?: "outline" | "default" | "destructive"; destructive?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const info = mode !== "on";
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button size={size} variant={variant} />}>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className={info ? "bg-primary/10 text-primary" : "bg-amber-500/10 text-amber-600"}>
            {info ? <Info /> : <TriangleAlert />}
          </AlertDialogMedia>
          <AlertDialogTitle>{mode === "off" ? `${menu} masih terkunci` : mode === "no-access" ? "Tidak punya hak ubah" : title}</AlertDialogTitle>
          <AlertDialogDescription>
            {mode === "off"
              ? `Data tidak diubah. Saklarnya ada di ${lockedWhere}. Untuk sementara, lakukan di aplikasi lama.`
              : mode === "no-access" ? `Role Anda hanya boleh melihat menu ${menu}. Minta admin memberi hak ubah di Security → Hak Akses Role.` : text}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{info ? "Tutup" : "Batal"}</AlertDialogCancel>
          {!info && (
            <AlertDialogAction variant={destructive ? "destructive" : "default"} disabled={pending}
              onClick={() => start(async () => {
                const res = await onConfirm();
                if (!res.ok) return void toast.error(res.error);
                toast.success(success);
                setOpen(false);
                router.refresh();
              })}>
              {pending ? "Menyimpan…" : confirmLabel}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
