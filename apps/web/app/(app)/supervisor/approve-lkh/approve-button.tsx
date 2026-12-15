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
import { approveLkh } from "./actions";

/**
 * Cara kerja tombol Approve:
 * - `off`: saklar Approve LKH terkunci (Security → Saklar Approve) → hanya penjelasan, tidak ada request.
 * - `no-access`: role tidak punya hak ubah menu Approve LKH → hanya penjelasan.
 * - `on`: konfirmasi, lalu approve (App_Status APP, Data_Status HOLD; kemudian dikirim ke sistem inti).
 */
export type ApproveMode = "off" | "no-access" | "on";

export function ApproveLkhButton({ lkhNo, mode, size = "default" }: { lkhNo: string; mode: ApproveMode; size?: "default" | "sm" }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const info = mode !== "on";
  const title = mode === "off" ? "Approve LKH masih terkunci" : mode === "no-access" ? "Tidak punya hak approve" : `Approve LKH ${lkhNo}?`;
  const text = mode === "off"
    ? `LKH ${lkhNo} tidak diubah. Saklarnya dibuka di Security → Saklar Approve. Untuk sementara, approve dilakukan di aplikasi lama; datanya akan muncul di sini sebagai Approved.`
    : mode === "no-access"
      ? "Role Anda hanya boleh melihat menu Approve LKH. Minta admin memberi hak ubah di Security → Hak Akses Role."
      : "Hasil kunjungan dan pembayaran LKH ini akan dikirim ke sistem inti. Approve tidak bisa dibatalkan dari aplikasi ini.";

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button size={size} />}>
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
                const res = await approveLkh(lkhNo);
                if (!res.ok) return void toast.error(res.error);
                toast.success(`LKH ${lkhNo} di-approve.`);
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
