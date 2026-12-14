"use client";

import { useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createTestItem } from "./actions";

const schema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi.").max(100, "Maksimal 100 karakter."),
  note: z.string().trim().max(500, "Maksimal 500 karakter."),
  amount: z.coerce.number<string>({ error: "Harus angka." }).min(0, "Tidak boleh negatif."),
});
type FormInput = z.input<typeof schema>;
type FormOutput = z.output<typeof schema>;

export function TestItemForm() {
  const [pending, startTransition] = useTransition();
  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", note: "", amount: "0" },
  });
  const { errors } = form.formState;

  const onSubmit = (v: FormOutput) =>
    startTransition(async () => {
      const res = await createTestItem({ name: v.name, note: v.note || undefined, amount: v.amount });
      if (!res.ok) return void toast.error(res.error);
      toast.success(`Tersimpan: #${res.data?.id} ${res.data?.name}`);
      form.reset();
    });

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-3 rounded-lg border p-4 sm:grid-cols-[1fr_1.5fr_10rem_auto] sm:items-start">
      <Field data-invalid={!!errors.name}>
        <FieldLabel htmlFor="name">Nama</FieldLabel>
        <Input id="name" autoComplete="off" aria-invalid={!!errors.name} {...form.register("name")} />
        <FieldError errors={[errors.name]} />
      </Field>
      <Field data-invalid={!!errors.note}>
        <FieldLabel htmlFor="note">Catatan</FieldLabel>
        <Input id="note" autoComplete="off" aria-invalid={!!errors.note} {...form.register("note")} />
        <FieldError errors={[errors.note]} />
      </Field>
      <Field data-invalid={!!errors.amount}>
        <FieldLabel htmlFor="amount">Jumlah</FieldLabel>
        <Input id="amount" inputMode="decimal" aria-invalid={!!errors.amount} {...form.register("amount")} />
        <FieldError errors={[errors.amount]} />
      </Field>
      <Button type="submit" disabled={pending} className="sm:mt-6">
        <Plus /> {pending ? "Menyimpan…" : "Tambah"}
      </Button>
    </form>
  );
}
