import { NextResponse, type NextRequest } from "next/server";
import { TOKEN_COOKIE } from "@/lib/constants";
import { publicUrl } from "@/lib/public-url";

// Cek awal saja: tanpa cookie sesi → ke halaman login. Otorisasi sebenarnya dilakukan API di setiap request.
export function proxy(request: NextRequest) {
  const hasSession = request.cookies.has(TOKEN_COOKIE);
  const { pathname, search } = request.nextUrl;
  if (!hasSession && pathname !== "/login" && pathname !== "/login/session") {
    const url = publicUrl("/login", request);
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:png|jpg)$).*)"],
};
