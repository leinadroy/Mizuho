# Mizuho

Monorepo aplikasi Mizuho: Next.js (web) → NestJS (API) → SQL Server. Tech stack dan konvensi kode:
[Docs/tech-stack.md](Docs/tech-stack.md).

## Isi repo

| Folder | Isi |
|---|---|
| `apps/api/` | REST API: NestJS 12 + Prisma 7 (`@prisma/adapter-mssql`), port **4000** |
| `apps/web/` | Web: Next.js 16 + Tailwind + shadcn/ui + TanStack Table, port **3001** |
| `packages/shared/` | Type/DTO bersama (ESM), mis. `ListParams`, `ListResponse` |
| `tools/` | Script pendukung |
| `Docs/` | Dokumentasi |

## Menjalankan di lokal

Kebutuhan: Node.js 22+, npm, SQL Server (lokal atau server) dengan login SQL Server Authentication dan TCP/IP aktif.

1. Salin `apps/api/.env.example` → `apps/api/.env`, isi `DATABASE_URL`.
2. Salin `apps/web/.env.example` → `apps/web/.env.local`.

```powershell
npm run install:all
```

```powershell
npm run dev:api
```

```powershell
npm run dev:web
```

Buka http://localhost:3001. Halaman awal menampilkan status web, API, dan koneksi database.
API: http://localhost:4000/api, Swagger: http://localhost:4000/api/docs, health: http://localhost:4000/api/health.

- Setelah mengubah `packages/shared`, jalankan `npm run build:shared`.
- Setelah mengubah `apps/api/prisma/schema.prisma`, jalankan `npm --prefix apps/api run db:generate`
  (atau `db:migrate` untuk membuat migrasi; `db:pull` untuk mengambil struktur dari database yang sudah ada).

## Menambah fitur

- API: `apps/api/src/modules/<fitur>/` berisi `<fitur>.module.ts`, `.controller.ts`, `.service.ts`, `dto/`;
  daftarkan module di `src/app.module.ts`. Endpoint list menerima `ListQueryDto` dan mengembalikan `paginated(...)`
  (`src/common/list-query.dto.ts`).
- Web: halaman di `apps/web/app/`, data lewat `apiFetch` (`lib/api.ts`), tabel pakai `DataTable`
  (`components/data-table/`) dengan parameter dari `listQuery` (`lib/list-params.ts`).

## Build

```powershell
npm run build
```

Hentikan dev server sebelum build (build menulis ulang `.next` dan `dist`).
