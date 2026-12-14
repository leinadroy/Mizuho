import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Logo } from "@/components/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Login" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  return (
    <main className="flex min-h-svh items-start justify-center bg-muted px-4 pt-[12vh]">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="py-2"><Logo className="mx-auto h-16" priority /></CardTitle>
          <CardDescription className="text-center">Web Monitoring Mobile Collection. Masuk dengan akun Anda.</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm next={next} expired={sp.expired === "1"} />
        </CardContent>
      </Card>
    </main>
  );
}
