"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Search } from "lucide-react";
import { toast } from "sonner";
import type { EmployeeOption, LegacyRoleOption, SupervisorOption } from "@mizuho/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SearchSelect } from "@/components/ui/search-select";
import { createLegacyUser, resetLegacyUserFailed, searchEmployees, updateLegacyUser } from "./actions";
import { createUserSchema, updateUserSchema, type CreateUserValues, type UpdateUserValues } from "./schema";

type Options = { roles: LegacyRoleOption[]; branches: { id: string; name: string }[]; supervisors: SupervisorOption[] };
type Common = Pick<CreateUserValues, "role" | "email" | "mobilePhone" | "jabatan" | "spvNik">;

const NoSpv = "__none__";
const BACK = "/administrator/users";

/** Isian yang sama di Tambah dan Edit: role, email, no. HP, jabatan, atasan. */
function CommonFields<T extends Common>({ control, register, errors, options, disabled, currentSpv }: {
  control: Control<T>; register: UseFormRegister<T>; errors: FieldErrors<Common>; options: Options; disabled: boolean;
  currentSpv?: { nik: string; name: string | null };
}) {
  const c = control as unknown as Control<Common>;
  const r = register as unknown as UseFormRegister<Common>;
  const roleItems = options.roles.map((x) => ({ value: x.code, label: `${x.code} - ${x.name}` }));
  const spvItems = [{ value: NoSpv, label: "Tanpa atasan" },
    ...options.supervisors.map((s) => ({ value: s.nik, label: `${s.name ?? s.nik} (${s.role}, ${s.nik})` }))];
  if (currentSpv && !options.supervisors.some((s) => s.nik === currentSpv.nik)) {
    spvItems.push({ value: currentSpv.nik, label: `${currentSpv.name ?? currentSpv.nik} (atasan sekarang, ${currentSpv.nik})` });
  }
  return (
    <>
      <Field data-invalid={!!errors.role}>
        <FieldLabel htmlFor="role">User Role</FieldLabel>
        <Controller control={c} name="role" render={({ field }) => (
          <SearchSelect items={roleItems} value={field.value || null} onValueChange={(v) => field.onChange(v ?? "")} id="role" className="w-full" placeholder="Pilih role" disabled={disabled} />
        )} />
        <FieldError errors={[errors.role]} />
      </Field>
      <Field data-invalid={!!errors.spvNik}>
        <FieldLabel htmlFor="spvNik">Atasan (Supervisor / ARH)</FieldLabel>
        <Controller control={c} name="spvNik" render={({ field }) => (
          <SearchSelect items={spvItems} value={field.value || NoSpv} onValueChange={(v) => field.onChange(!v || v === NoSpv ? "" : v)} id="spvNik" className="w-full" disabled={disabled} />
        )} />
        <FieldDescription>Untuk kolektor: SPV atau ARH yang memegangnya.</FieldDescription>
        <FieldError errors={[errors.spvNik]} />
      </Field>
      <Field data-invalid={!!errors.email}>
        <FieldLabel htmlFor="email">Email</FieldLabel>
        <Input id="email" type="email" aria-invalid={!!errors.email} {...r("email")} />
        <FieldError errors={[errors.email]} />
      </Field>
      <Field data-invalid={!!errors.mobilePhone}>
        <FieldLabel htmlFor="mobilePhone">No. HP</FieldLabel>
        <Input id="mobilePhone" inputMode="tel" aria-invalid={!!errors.mobilePhone} {...r("mobilePhone")} />
        <FieldError errors={[errors.mobilePhone]} />
      </Field>
      <Field data-invalid={!!errors.jabatan}>
        <FieldLabel htmlFor="jabatan">Jabatan</FieldLabel>
        <Input id="jabatan" readOnly tabIndex={-1} className="bg-muted/50" placeholder="Otomatis dari role" {...r("jabatan")} />
        <FieldDescription>Diisi otomatis dari nama role saat disimpan, seperti aplikasi lama.</FieldDescription>
        <FieldError errors={[errors.jabatan]} />
      </Field>
    </>
  );
}

function Footer({ canSave, pending, dirty, label }: { canSave: boolean; pending: boolean; dirty: boolean; label: string }) {
  return (
    <div className="sticky bottom-0 mt-4 flex gap-2 border-t bg-background py-3">
      {canSave && <Button type="submit" disabled={pending || !dirty}>{pending ? "Menyimpan…" : label}</Button>}
      <Button variant="outline" nativeButton={false} render={<Link href={BACK} />}>Back To List</Button>
    </div>
  );
}

/** Pilih karyawan dari master karyawan (cari ke server). */
function EmployeePicker({ value, onPick, disabled }: { value: EmployeeOption | null; onPick: (e: EmployeeOption | null) => void; disabled: boolean }) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<EmployeeOption[]>([]);
  const [loading, start] = useTransition();
  useEffect(() => {
    if (value) return;
    const t = setTimeout(() => start(async () => {
      const res = await searchEmployees(q);
      setItems(res.ok ? res.data! : []);
      if (!res.ok) toast.error(res.error);
    }), 300);
    return () => clearTimeout(t);
  }, [q, value]);

  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm">
        <div><div className="font-medium">{value.name}</div><div className="text-xs text-muted-foreground">{value.nik} · {value.branchName ?? value.branchId}</div></div>
        <Button type="button" variant="outline" size="sm" onClick={() => onPick(null)} disabled={disabled}>Ganti</Button>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari NIK / nama karyawan…" className="pl-8" disabled={disabled} />
      </div>
      <ul className="max-h-60 divide-y overflow-y-auto rounded-md border text-sm">
        {items.map((e) => (
          <li key={e.nik}>
            <button type="button" className="w-full px-3 py-2 text-left hover:bg-muted/50" onClick={() => onPick(e)} disabled={disabled}>
              <span className="font-medium">{e.name}</span>
              <span className="block text-xs text-muted-foreground">{e.nik} · {e.branchName ?? e.branchId ?? "-"}{e.job ? ` · ${e.job}` : ""}</span>
            </button>
          </li>
        ))}
        {!items.length && <li className="px-3 py-4 text-center text-muted-foreground">{loading ? "Mencari…" : "Tidak ada karyawan tanpa user yang cocok."}</li>}
      </ul>
    </div>
  );
}

export function CreateUserForm({ options, canSave }: { options: Options; canSave: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [emp, setEmp] = useState<EmployeeOption | null>(null);
  const form = useForm<CreateUserValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { nik: "", role: "", email: "", mobilePhone: "", jabatan: "", spvNik: "" },
  });
  const { errors } = form.formState;
  const pick = (e: EmployeeOption | null) => { setEmp(e); form.setValue("nik", e?.nik ?? "", { shouldValidate: !!e, shouldDirty: true }); };

  const onSubmit = form.handleSubmit((values) => start(async () => {
    const res = await createLegacyUser(values);
    if (!res.ok) return void toast.error(res.error);
    toast.success(`User ${values.nik} dibuat. Password awal = Default Password di Mobile Setup.`);
    router.push(BACK);
  }));

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-3xl">
      <Card>
        <CardContent>
          <fieldset disabled={!canSave || pending}>
            <FieldGroup className="grid gap-5 md:grid-cols-2">
              <Field data-invalid={!!errors.nik} className="md:col-span-2">
                <FieldLabel>Karyawan</FieldLabel>
                <EmployeePicker value={emp} onPick={pick} disabled={!canSave || pending} />
                <FieldDescription>NIK, nama, dan cabang diambil dari master karyawan. User ID = NIK.</FieldDescription>
                <FieldError errors={[errors.nik]} />
              </Field>
              <CommonFields control={form.control} register={form.register} errors={errors} options={options} disabled={!canSave || pending} />
            </FieldGroup>
          </fieldset>
        </CardContent>
      </Card>
      <Footer canSave={canSave} pending={pending} dirty={!!emp} label="Tambah User" />
    </form>
  );
}

export function EditUserForm({ userId, nik, failedAttempt, maxFailed, initial, spvName, options, canSave }: {
  userId: string; nik: string; failedAttempt: number; maxFailed: number | null; initial: UpdateUserValues; spvName: string | null;
  options: Options; canSave: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useForm<UpdateUserValues>({ resolver: zodResolver(updateUserSchema), defaultValues: initial });
  const { errors, isDirty } = form.formState;
  const branchItems = options.branches.map((b) => ({ value: b.id, label: `${b.id} - ${b.name}` }));

  const onSubmit = form.handleSubmit((values) => start(async () => {
    const res = await updateLegacyUser(userId, values);
    if (!res.ok) return void toast.error(res.error);
    toast.success("User berhasil diperbarui.");
    router.push(BACK);
  }));
  const reset = () => start(async () => {
    const res = await resetLegacyUserFailed(userId);
    if (!res.ok) return void toast.error(res.error);
    toast.success("Salah login di-reset; user bisa login lagi.");
    router.refresh();
  });

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-3xl">
      <Card>
        <CardContent>
          <fieldset disabled={!canSave || pending}>
            <FieldGroup className="grid gap-5 md:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="nik">Employee NIK</FieldLabel>
                <Input id="nik" value={nik || "-"} readOnly disabled />
              </Field>
              <Field>
                <FieldLabel htmlFor="userId">User ID</FieldLabel>
                <Input id="userId" value={userId} readOnly disabled />
              </Field>
              <Field data-invalid={!!errors.name}>
                <FieldLabel htmlFor="name">Employee Name</FieldLabel>
                <Input id="name" aria-invalid={!!errors.name} {...form.register("name")} />
                <FieldError errors={[errors.name]} />
              </Field>
              <Field data-invalid={!!errors.branchId}>
                <FieldLabel htmlFor="branchId">Branch</FieldLabel>
                <Controller control={form.control} name="branchId" render={({ field }) => (
                  <SearchSelect items={branchItems} value={field.value || null} onValueChange={(v) => field.onChange(v ?? "")} id="branchId" className="w-full" placeholder="Pilih cabang" disabled={!canSave || pending} />
                )} />
                <FieldError errors={[errors.branchId]} />
              </Field>
              <CommonFields control={form.control} register={form.register} errors={errors} options={options} disabled={!canSave || pending}
                currentSpv={initial.spvNik ? { nik: initial.spvNik, name: spvName } : undefined} />
              <Field orientation="horizontal" className="self-end">
                <Controller control={form.control} name="active" render={({ field }) => (
                  <Checkbox id="active" checked={field.value} onCheckedChange={(v) => field.onChange(!!v)} />
                )} />
                <FieldLabel htmlFor="active">Aktif</FieldLabel>
                <FieldDescription>Nonaktif = tidak bisa login di aplikasi lama, HP, maupun Mizuho.</FieldDescription>
              </Field>
              <Field className="md:col-span-2">
                <FieldLabel>Salah login</FieldLabel>
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <span className="tabular-nums">{failedAttempt}{maxFailed ? ` dari maks. ${maxFailed}` : ""}</span>
                  {maxFailed !== null && failedAttempt >= maxFailed && <span className="text-destructive">Terblokir</span>}
                  {canSave && failedAttempt > 0 && <Button type="button" variant="outline" size="sm" onClick={reset} disabled={pending}>Reset salah login</Button>}
                </div>
              </Field>
            </FieldGroup>
          </fieldset>
        </CardContent>
      </Card>
      <Footer canSave={canSave} pending={pending} dirty={isDirty} label="Save" />
    </form>
  );
}
