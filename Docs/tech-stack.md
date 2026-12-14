# Tech Stack — Mizuho

Standar teknologi untuk semua aplikasi di project ini.

## Ringkasan

| Lapisan | Teknologi | Alasan |
|---|---|---|
| Frontend / Web | **Next.js** (App Router, TypeScript) | SEO bagus (SSR/SSG), routing & rendering bawaan |
| Backend / API | **NestJS** (TypeScript) | Struktur modul rapi, cocok untuk REST API, validasi & DI bawaan |
| Styling | **Tailwind CSS** | Utility-first, konsisten, cepat |
| Komponen UI | **shadcn/ui** | Komponen siap pakai (Radix UI + Tailwind), kode ada di repo sendiri |
| Tabel data | **shadcn/ui Data Table** (TanStack Table) | Sorting, filter, pagination, column visibility, row selection |
| ORM | **Prisma** (provider `sqlserver`, adapter `@prisma/adapter-mssql`) | Schema type-safe, query client otomatis |
| Database | **Microsoft SQL Server** | Database standar aplikasi |
| Bahasa | **TypeScript** di frontend dan backend | Satu bahasa, type bisa dibagi antar app |

## Arsitektur

```
Browser
  │
  ▼
Next.js (apps/web)          ← halaman, SEO, UI (Tailwind + shadcn/ui + Data Table)
  │  fetch / REST (JSON)
  ▼
NestJS (apps/api)           ← business logic, auth, validasi, REST API
  │  Prisma Client
  ▼
SQL Server                  ← data aplikasi
```

- Next.js **tidak** mengakses database langsung; semua data lewat API NestJS.
- Prisma hanya dipakai di NestJS (`apps/api`).

## Struktur folder (monorepo)

```
Mizuho/
├── apps/
│   ├── web/                # Next.js + Tailwind + shadcn/ui
│   │   ├── app/            # App Router (pages, layouts)
│   │   ├── components/
│   │   │   ├── ui/         # komponen shadcn/ui (hasil `npx shadcn add ...`)
│   │   │   └── data-table/ # komponen Data Table reusable
│   │   └── lib/
│   └── api/                # NestJS
│       ├── src/
│       │   ├── modules/    # 1 folder per fitur
│       │   └── prisma/     # PrismaService
│       └── prisma/
│           └── schema.prisma
├── packages/
│   └── shared/             # type / DTO yang dipakai web dan api
├── docs/
└── tools/                  # script pendukung
```

## Konvensi

### Frontend (Next.js)
- App Router + Server Components secara default; `"use client"` hanya untuk komponen interaktif.
- Halaman publik pakai `generateMetadata` untuk SEO (title, description, Open Graph).
- Styling hanya pakai Tailwind; jangan tambah CSS framework lain.
- Komponen UI ambil dari shadcn/ui dulu sebelum membuat sendiri.
- Form: `react-hook-form` + `zod` (pola bawaan shadcn/ui Form).

### Data Table
- Pakai pola **shadcn/ui Data Table** (TanStack Table `@tanstack/react-table`).
- Satu komponen `DataTable` generik di `components/data-table/`, kolom didefinisikan per halaman (`columns.tsx`).
- Fitur standar: sorting, filter/search, pagination, show/hide kolom.
- Untuk data besar, pagination & filter dilakukan **di server** (API NestJS menerima `page`, `pageSize`, `sort`, `search`).

### Backend (NestJS)
- Satu module per fitur: `*.module.ts`, `*.controller.ts`, `*.service.ts`, `dto/`.
- Validasi input dengan `class-validator` + `ValidationPipe` global.
- Response list memakai format: `{ data: [...], total, page, pageSize }`.
- Dokumentasi API dengan Swagger (`@nestjs/swagger`).

### Database (Prisma + SQL Server)
- Schema di `apps/api/prisma/schema.prisma` dengan `datasource db { provider = "sqlserver" }`.
- Koneksi lewat driver adapter `@prisma/adapter-mssql` (paket `mssql`) di `PrismaService`.
- Nama model PascalCase dan field camelCase, di-map ke nama tabel/kolom di database dengan `@@map`/`@map`.
- Koneksi lewat `DATABASE_URL` di `.env` (tidak di-commit; template di `.env.example`), format SQL Server:
  `sqlserver://HOST:1433;database=NAMA_DB;user=USER;password=PASSWORD;encrypt=true;trustServerCertificate=true`
  (`trustServerCertificate=true` hanya untuk development / sertifikat self-signed).
- Pagination di SQL Server memakai `OFFSET ... FETCH NEXT` (Prisma `skip`/`take` sudah menangani ini; query
  raw wajib punya `ORDER BY`).
- Perhatikan tipe khusus SQL Server: teks Unicode pakai `NVARCHAR` (`@db.NVarChar(n)`), tanggal/jam pakai
  `DATETIME2` (`@db.DateTime2`), uang pakai `DECIMAL(18,2)` (`@db.Decimal(18, 2)`).

## Catatan: database

- Development memakai SQL Server lokal (SQL Server Developer/Express atau container Docker
  `mcr.microsoft.com/mssql/server`).
- Server, nama database, dan aturan akses production (read-only atau boleh ditulis, perlu VPN atau tidak)
  dicatat di sini setelah ditentukan.
