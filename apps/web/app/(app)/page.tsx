import Link from "next/link";
import { canView, type HealthResponse } from "@mizuho/shared";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch, ApiError } from "@/lib/api";
import { getMe } from "@/lib/session";

/** Beranda: sapaan + status web → API → SQL Server. */
export default async function Home() {
  const me = await getMe();
  let health: HealthResponse | null = null;
  let apiError: string | null = null;
  try {
    health = await apiFetch<HealthResponse>("/health", { auth: false });
  } catch (e) {
    apiError = e instanceof ApiError ? e.message : String(e);
  }

  return (
    <div>
      <PageHeader title={`Halo, ${me.user.fullName}`} description={`Login sebagai ${me.user.username} (role ${me.user.roleName}).`} />
      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle>Status sistem</CardTitle>
          <CardDescription>Next.js → NestJS → SQL Server</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <Row label="Web (Next.js)" ok />
          <Row label="API (NestJS)" ok={!!health} detail={apiError ?? undefined} />
          <Row label="Database (SQL Server)" ok={health?.database === "ok"} detail={health?.message} />
          {canView(me.access, "test") && (
            <Link href="/test" className="inline-block pt-2 font-medium text-primary hover:underline">
              Buka halaman Test Database →
            </Link>
          )}
        </CardContent>
      </Card>
    </div>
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
