import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Login" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  return (
    <main className="flex min-h-svh items-start justify-center bg-muted px-4 pt-[12vh]">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl">Mizuho</CardTitle>
          <CardDescription>Masuk dengan akun Anda.</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm next={next} expired={sp.expired === "1"} />
        </CardContent>
      </Card>
    </main>
  );
}
