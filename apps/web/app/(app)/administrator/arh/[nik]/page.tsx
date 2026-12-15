import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Pencil, Users } from "lucide-react";
import type { ArhDetail } from "@mizuho/shared";
import { Forbidden, PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiFetch, runAction } from "@/lib/api";
import { LoadError, ReadOnlyNote } from "@/lib/legacy-list";
import { getAccess } from "@/lib/session";
import { ActiveBadge } from "../../users/legacy-users-table";

export const metadata: Metadata = { title: "Detail ARH" };

/** Satu Area Recovery Head beserta employee yang dipegangnya (mc_mst_users.spv_nik). */
export default async function ArhDetailPage({ params }: PageProps<"/administrator/arh/[nik]">) {
  const { view, edit } = await getAccess("arh");
  if (!view) return <><PageHeader title="Detail ARH" /><Forbidden /></>;
  const { nik } = await params;
  const res = await runAction(() => apiFetch<ArhDetail>(`/administrator/arh/${encodeURIComponent(decodeURIComponent(nik))}`));
  const back = <Link href="/administrator/arh" className={buttonVariants({ variant: "outline" })}><ArrowLeft /> Kembali</Link>;
  if (!res.ok) return <><PageHeader title="Detail ARH" actions={back} /><LoadError message={res.error} /></>;
  const { arh, collectors, writeEnabled } = res.data!;
  const editBtn = edit && (
    <>
      <Link href={`/administrator/arh/${encodeURIComponent(arh.nik)}/profile`} className={buttonVariants({ variant: "outline" })}><Pencil /> Edit</Link>
      <Link href={`/administrator/arh/${encodeURIComponent(arh.nik)}/edit`} className={buttonVariants()}><Users /> Edit Collectors</Link>
    </>
  );

  return (
    <div className="space-y-4">
      <PageHeader title={arh.name ?? arh.nik} description={`Area Recovery Head · NIK ${arh.nik} · ${arh.branchName ?? ""}`}
        actions={<div className="flex gap-2">{back}{editBtn}</div>} />
      {!writeEnabled && <ReadOnlyNote>Edit Collectors belum diaktifkan di server; tambah atau lepas employee masih di aplikasi lama.</ReadOnlyNote>}
      {writeEnabled && !edit && <p className="text-xs text-muted-foreground">Role Anda hanya boleh melihat. Edit Collectors perlu hak ubah menu Area Recovery Head.</p>}
      <p className="text-sm text-muted-foreground">{collectors.length} employee di bawah ARH ini.</p>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>No</TableHead>
              <TableHead>Employee NIK</TableHead>
              <TableHead>Employee Name</TableHead>
              <TableHead>Branch</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {collectors.length ? collectors.map((c, i) => (
              <TableRow key={c.userId}>
                <TableCell>{i + 1}</TableCell>
                <TableCell className="font-medium">{c.nik ?? c.userId}</TableCell>
                <TableCell>{c.name}</TableCell>
                <TableCell>{c.branchName ?? c.branchId}</TableCell>
                <TableCell>{c.roleName ?? c.role}</TableCell>
                <TableCell>{c.email}</TableCell>
                <TableCell><ActiveBadge active={c.active} /></TableCell>
              </TableRow>
            )) : (
              <TableRow><TableCell colSpan={7} className="h-20 text-center text-muted-foreground">Belum ada employee.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
