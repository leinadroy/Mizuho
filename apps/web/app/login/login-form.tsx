"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { loginSchema, type LoginValues } from "./schema";

/** Hanya path lokal yang boleh jadi tujuan setelah login (cegah open redirect). */
const safeNext = (next?: string) => (next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/");

export function LoginForm({ next, expired }: { next?: string; expired?: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(expired ? "Sesi login sudah berakhir. Silakan login kembali." : null);
  const form = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { username: "", password: "" } });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch("/login/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        });
        const result = await response.json();
        if (!response.ok) {
          setError(result.message || "Login gagal.");
          return;
        }
        window.location.assign(safeNext(next));
      } catch {
        setError("Server tidak dapat dihubungi. Silakan coba lagi.");
      }
    });
  });

  // Gaya field & tombol meniru login aplikasi lama: label tebal abu, input bergaris bawah, tombol cyan kecil di tengah.
  const label = "text-[13.3px] font-bold text-[#627077]";
  const input = "h-[34px] rounded-none border-0 border-b border-[#d7dfe3] bg-transparent px-0 text-[13.3px] text-[#575b5d] shadow-none focus-visible:border-[#00cce8] focus-visible:ring-0 aria-invalid:border-destructive";
  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="space-y-[26px]">
        {error && <p role="alert" className="rounded-[4px] border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</p>}
        <Field data-invalid={!!errors.username} className="gap-1">
          <FieldLabel htmlFor="username" className={label}>Username</FieldLabel>
          <Input id="username" autoComplete="username" autoFocus aria-invalid={!!errors.username} className={input} {...form.register("username")} />
          <FieldError errors={[errors.username]} className="text-xs" />
        </Field>
        <Field data-invalid={!!errors.password} className="gap-1">
          <FieldLabel htmlFor="password" className={label}>Password</FieldLabel>
          <Input id="password" type="password" autoComplete="current-password" aria-invalid={!!errors.password} className={input} {...form.register("password")} />
          <FieldError errors={[errors.password]} className="text-xs" />
        </Field>
        <div className="flex justify-center pt-1">
          <button type="submit" disabled={pending}
            className="h-[35px] rounded-[4px] bg-[#00cce8] px-3 text-sm text-white shadow-[0_7px_10px_-5px_#91ddf3] transition-colors hover:bg-[#00b8d1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00cce8] disabled:opacity-60">
            {pending ? "Memproses…" : "Login"}
          </button>
        </div>
      </div>
    </form>
  );
}
