"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck, Info, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogMedia, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { ApproveMode } from "./approve-lkh/approve-button";
import { approveDoc } from "./approve-doc-actions";

const NAME = { cc: "Approve CC", skt: "Approve SKT" } as const;

/** Tombol Approve satu CC / satu jaminan SKT; mode sama seperti Approve LKH (off / no-access / on). */
export function ApproveDocButton({ kind, label, keys, mode }: {
  kind: "cc" | "skt"; label: string; mode: ApproveMode;
  keys: { ccId: string; contractNo: string } | { sktNo: string; collateralNo: string };
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const info = mode !== "on";
  const title = mode === "off" ? `${NAME[kind]} masih terkunci` : mode === "no-access" ? "Tidak punya hak approve" : `Approve ${label}?`;
  const text = mode === "off"
    ? `${label} tidak diubah. Saklarnya dibuka di Security → Saklar Approve. Untuk sementara, approve dilakukan di aplikasi lama; datanya akan muncul di sini sebagai Approved.`
    : mode === "no-access"
      ? `Role Anda hanya boleh melihat menu ${NAME[kind]}. Minta admin memberi hak ubah di Security → Hak Akses Role.`
      : "Data ini akan dikirim ke sistem inti. Approve tidak bisa dibatalkan dari aplikasi ini.";

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button size="sm" />}>
        <CheckCheck /> Approve
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className={info ? "bg-primary/10 text-primary" : "bg-amber-500/10 text-amber-600"}>
            {info ? <Info /> : <TriangleAlert />}
          </AlertDialogMedia>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{info ? "Tutup" : "Batal"}</AlertDialogCancel>
          {!info && (
            <AlertDialogAction disabled={pending}
              onClick={() => start(async () => {
                const res = await approveDoc(kind, keys);
                if (!res.ok) return void toast.error(res.error);
                toast.success(`${label} di-approve.`);
                setOpen(false);
                router.refresh();
              })}>
              {pending ? "Menyimpan…" : "Ya, approve"}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
