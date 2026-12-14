/** Redirect ke browser memakai origin publik (di server di balik reverse proxy), bukan alamat bind server. */
export function publicUrl(path: string, request: Request): URL {
  return new URL(path, process.env.MIZUHO_PUBLIC_ORIGIN || request.url);
}
