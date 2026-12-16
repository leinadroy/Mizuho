"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SearchSelect } from "@/components/ui/search-select";
import { saveArhProfile } from "./actions";
import { arhProfileSchema, type ArhProfileValues } from "./schema";

type Props = {
  nik: string;
  userId: string;
  initial: ArhProfileValues;
  branches: { id: string; name: string }[];
  canSave: boolean;
};

/** Form Edit data karyawan ARH (mc_mst_users). NIK dan User ID hanya ditampilkan. */
export function ArhProfileForm({ nik, userId, initial, branches, canSave }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useForm<ArhProfileValues>({ resolver: zodResolver(arhProfileSchema), defaultValues: initial });
  const { errors, isDirty } = form.formState;
  const branchItems = branches.map((b) => ({ value: b.id, label: `${b.id} - ${b.name}` }));

  const onSubmit = form.handleSubmit((values) =>
    start(async () => {
      const res = await saveArhProfile(nik, values);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Data Area Recovery Head berhasil diperbarui.");
      router.push("/administrator/arh");
      router.refresh();
    }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-3xl">
      <Card>
        <CardContent>
          <fieldset disabled={!canSave || pending}>
            <FieldGroup className="grid gap-5 md:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="nik">Employee NIK</FieldLabel>
                <Input id="nik" value={nik} readOnly disabled />
              </Field>
              <Field>
                <FieldLabel htmlFor="userId">User ID</FieldLabel>
                <Input id="userId" value={userId} readOnly disabled />
              </Field>
              <Field data-invalid={!!errors.name}>
                <FieldLabel htmlFor="name">Employee Name</FieldLabel>
                <Input id="name" aria-invalid={!!errors.name} {...form.register("name")} />
                <FieldDescription>Ikut diperbarui di data employee yang dipegang ARH ini.</FieldDescription>
                <FieldError errors={[errors.name]} />
              </Field>
              <Field data-invalid={!!errors.email}>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input id="email" type="email" aria-invalid={!!errors.email} {...form.register("email")} />
                <FieldError errors={[errors.email]} />
              </Field>
              <Field data-invalid={!!errors.branchId}>
                <FieldLabel htmlFor="branchId">Branch</FieldLabel>
                <Controller control={form.control} name="branchId" render={({ field }) => (
                  <SearchSelect items={branchItems} value={field.value || null} onValueChange={(v) => field.onChange(v ?? "")} id="branchId" className="w-full" aria-invalid={!!errors.branchId} placeholder="Pilih cabang" disabled={!canSave || pending} />
                )} />
                <FieldError errors={[errors.branchId]} />
              </Field>
              <Field data-invalid={!!errors.mobilePhone}>
                <FieldLabel htmlFor="mobilePhone">No. HP</FieldLabel>
                <Input id="mobilePhone" inputMode="tel" aria-invalid={!!errors.mobilePhone} {...form.register("mobilePhone")} />
                <FieldError errors={[errors.mobilePhone]} />
              </Field>
              <Field data-invalid={!!errors.jabatan}>
                <FieldLabel htmlFor="jabatan">Jabatan</FieldLabel>
                <Input id="jabatan" readOnly tabIndex={-1} className="bg-muted/50" placeholder="Otomatis dari role" {...form.register("jabatan")} />
                <FieldDescription>Diisi otomatis dari nama role saat disimpan, seperti aplikasi lama.</FieldDescription>
                <FieldError errors={[errors.jabatan]} />
              </Field>
              <Field orientation="horizontal" className="self-end">
                <Controller control={form.control} name="active" render={({ field }) => (
                  <Checkbox id="active" checked={field.value} onCheckedChange={(v) => field.onChange(!!v)} />
                )} />
                <FieldLabel htmlFor="active">Aktif</FieldLabel>
                <FieldDescription>Nonaktif = tidak bisa login di aplikasi lama maupun Mizuho.</FieldDescription>
              </Field>
            </FieldGroup>
          </fieldset>
        </CardContent>
      </Card>
      <div className="sticky bottom-0 mt-4 flex gap-2 border-t bg-background py-3">
        {canSave && <Button type="submit" disabled={pending || !isDirty}>{pending ? "Menyimpan…" : "Save"}</Button>}
        <Button variant="outline" nativeButton={false} render={<Link href="/administrator/arh" />}>Back To List</Button>
      </div>
    </form>
  );
}
