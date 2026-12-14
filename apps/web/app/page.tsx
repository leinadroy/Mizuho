import Link from "next/link";
import type { HealthResponse } from "@mizuho/shared";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch, ApiError } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Halaman awal kerangka: cek web → API → SQL Server. Ganti dengan halaman aplikasi setelah fitur pertama dibuat. */
export default async function Home() {
  let health: HealthResponse | null = null;
  let apiError: string | null = null;
  try {
    health = await apiFetch<HealthResponse>("/health", { auth: false });
  } catch (e) {
    apiError = e instanceof ApiError ? e.message : String(e);
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 p-6">
      <Card>
        <CardHeader>
          <CardTitle>Mizuho</CardTitle>
          <CardDescription>Kerangka monorepo: Next.js → NestJS → SQL Server</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <Row label="Web (Next.js)" ok />
          <Row label="API (NestJS)" ok={!!health} detail={apiError ?? undefined} />
          <Row label="Database (SQL Server)" ok={health?.database === "ok"} detail={health?.message} />
          <Link href="/test" className="inline-block pt-2 font-medium text-primary hover:underline">
            Buka halaman Test Database →
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}

function Row({ label, ok, detail }: { label: string; ok: boolean; detail?: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b pb-2 last:border-0">
      <div>
        <div className="font-medium">{label}</div>
        {detail && <div className="text-xs text-muted-foreground">{detail}</div>}
      </div>
      <Badge variant={ok ? "default" : "destructive"}>{ok ? "OK" : "Gagal"}</Badge>
    </div>
  );
}
