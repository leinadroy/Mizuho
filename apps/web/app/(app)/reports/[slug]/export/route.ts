import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { reportBySlug } from "@mizuho/shared";
import { API_URL, TOKEN_COOKIE } from "@/lib/api";
import { publicUrl } from "@/lib/public-url";

const PASS = ["search", "sort", "order", "branch", "collector", "dateFrom", "dateTo", "docType", "photoType"];

/**
 * Unduh Excel satu laporan. Browser tidak memegang token API (cookie httpOnly), jadi file diambil dari API di sisi
 * server lalu diteruskan apa adanya. Hak akses dicek lagi oleh API.
 */
export async function GET(request: Request, ctx: RouteContext<"/reports/[slug]/export">) {
  const { slug } = await ctx.params;
  if (!reportBySlug(slug)) return new NextResponse("Laporan tidak ada.", { status: 404 });
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  if (!token) return NextResponse.redirect(publicUrl("/login", request));

  const src = new URL(request.url).searchParams;
  const qs = new URLSearchParams();
  for (const k of PASS) {
    const v = src.get(k);
    if (v) qs.set(k, v);
  }
  const res = await fetch(`${API_URL}/reports/${encodeURIComponent(slug)}/export?${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  }).catch(() => null);
  if (!res) return new NextResponse("API tidak dapat dihubungi.", { status: 503 });
  if (res.status === 401) return NextResponse.redirect(publicUrl("/login?expired=1", request));
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const msg = Array.isArray(body?.message) ? body.message.join(" ") : body?.message;
    return new NextResponse(msg || `Gagal membuat file (${res.status}).`, { status: res.status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  return new NextResponse(res.body, {
    headers: {
      "Content-Type": res.headers.get("Content-Type") ?? "application/octet-stream",
      "Content-Disposition": res.headers.get("Content-Disposition") ?? `attachment; filename="${slug}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
