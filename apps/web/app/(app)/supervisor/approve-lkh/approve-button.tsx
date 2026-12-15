"use client";

import { CheckCheck, Info } from "lucide-react";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogMedia, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/**
 * Tombol Approve LKH: SENGAJA BELUM ADA AKSI (permintaan user 2026-12-15). Klik hanya membuka penjelasan;
 * tidak ada request ke API dan tidak ada yang ditulis ke database lama. Aturan tulis yang sudah diketahui
 * (App_Status='APP', Data_Status='HOLD', lalu dikirim ke sistem inti) menunggu izin user.
 */
export function ApproveLkhButton({ lkhNo, size = "default" }: { lkhNo: string; size?: "default" | "sm" }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button size={size} />}>
        <CheckCheck /> Approve
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-primary/10 text-primary"><Info /></AlertDialogMedia>
          <AlertDialogTitle>Approve LKH belum diaktifkan</AlertDialogTitle>
          <AlertDialogDescription>
            LKH {lkhNo} tidak diubah. Untuk sementara, approve dilakukan di aplikasi lama; datanya akan muncul di sini
            sebagai Approved.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Tutup</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
