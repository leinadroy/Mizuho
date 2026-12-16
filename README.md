# Mizuho

Mizuho adalah pengganti web **"Web Monitoring" mobile collection** yang lama (dibuat dengan GeneXus). Isinya: monitoring
kolektor, approve LKH/CC/SKT, rekonsiliasi kasir, laporan, administrasi user, dan setting aplikasi HP. Repo ini monorepo:
web Next.js, REST API NestJS, dan Microsoft SQL Server, semuanya TypeScript.

Mizuho memakai dua database:

- **Database Mizuho** (`mizuho`): login, role, hak akses menu, dan Saklar Approve. Dikelola Prisma (migrasi).
- **Database aplikasi lama**: data penagihan dari HP kolektor dan sistem inti. Hampir semua dibaca saja; penulisan
  hanya lewat fitur tertentu yang dikunci saklar (lihat [Menulis ke database lama](#menulis-ke-database-lama)).

## Tech stack

| Lapisan | Teknologi |
|---|---|
| Web | Next.js 16 (App Router), port **3001** |
| UI | Tailwind CSS 4, shadcn/ui (base-nova), TanStack Table (Data Table), react-hook-form + zod |
| API | NestJS 12, class-validator, Swagger, port **4000** |
| ORM | Prisma 7 + `@prisma/adapter-mssql` |
| Database | Microsoft SQL Server (database lama: SQL Server 2016) |
| Kode bersama | `packages/shared` (`@mizuho/shared`) |
| Deploy uji | Docker + Docker Compose |

Detail dan konvensi kode: `Docs/tech-stack.md`.

## Arsitektur

```
Browser
  │
  ▼
Next.js  (apps/web)      halaman & UI; tidak pernah mengakses database langsung
  │  REST / JSON (JWT dari cookie httpOnly)
  ▼
NestJS   (apps/api)      business logic, validasi, hak akses, REST API (/api, Swagger di /api/docs)
  │                 │
  │ Prisma          │ LegacyDbService (SELECT; tulis hanya lewat update() + saklar)
  ▼                 ▼
DB Mizuho         DB aplikasi lama
```

## Modul

| Menu | Isi |
|---|---|
| Dashboard | Daily Target, Collector Performance, LKH History, Daily Monitoring, National Monitoring |
| Supervisor | Collector Monitoring, Approve LKH (+ Komentar Supervisor, Re Open Batch), Approve CC, Approve SKT (+ Cancel SKT), Collector Position, Documents, Cancel Kwitansi |
| Cashier | Reconcile per LKH, tukar Cash/Bank, cetak Tanda Terima |
| Report | 7 laporan, bisa diunduh sebagai Excel |
| Administrator | User Access Manager, Area Recovery Head, Cancel Approve |
| Mobile Setup | Parameter aplikasi HP kolektor |
| Security | Users, Role, Hak Akses Role, Saklar Approve |

## Struktur folder

```
Mizuho/
├── apps/
│   ├── api/                      # NestJS
│   │   ├── prisma/               # schema.prisma + migrasi database Mizuho
│   │   ├── scripts/              # seed, import user lama, hak akses awal role lama
│   │   ├── Dockerfile
│   │   └── src/
│   │       ├── common/           # ListQueryDto, guard, decorator, filter error DB
│   │       ├── legacy/           # akses database lama + saklar tulis
│   │       ├── prisma/           # PrismaService + adapter SQL Server
│   │       └── modules/          # 1 folder per fitur (auth, supervisor, cashier, reports, ...)
│   └── web/                      # Next.js
│       ├── app/(app)/            # halaman yang butuh login
│       ├── app/print/            # halaman cetak (Tanda Terima), di luar tampilan aplikasi
│       ├── components/           # ui/ (shadcn), data-table/, dialog tulis ke database lama
│       ├── lib/                  # apiFetch, listQuery, write-mode
│       └── Dockerfile
├── packages/shared/              # type, DTO, menu, definisi laporan: dipakai web & api
├── docker-compose.yml
├── Docs/                         # dokumentasi (sebagian tidak di-commit)
└── tools/                        # script pendukung
```

## Menjalankan di lokal

### Kebutuhan

- Node.js 22+ dan npm
- SQL Server dengan **SQL Server Authentication** dan **TCP/IP** aktif, untuk database Mizuho (lokal atau server)
- Akses ke database aplikasi lama (opsional; tanpa itu modul yang membacanya menampilkan pesan "belum diatur")

### 1. Siapkan database Mizuho

Contoh lewat `sqlcmd` (ganti nama dan password):

```sql
CREATE DATABASE mizuho;
GO
CREATE LOGIN mizuho_app WITH PASSWORD = 'GantiPasswordKuat!1';
GO
USE mizuho;
CREATE USER mizuho_app FOR LOGIN mizuho_app;
ALTER ROLE db_owner ADD MEMBER mizuho_app;
GO
-- Database bayangan untuk prisma migrate dev (SHADOW_DATABASE_URL)
CREATE DATABASE mizuho_shadow;
GO
USE mizuho_shadow;
CREATE USER mizuho_app FOR LOGIN mizuho_app;
ALTER ROLE db_owner ADD MEMBER mizuho_app;
GO
```

### 2. Isi file env

Salin file contoh, lalu isi nilainya (file `.env` tidak pernah di-commit):

```powershell
Copy-Item apps/api/.env.example apps/api/.env
```

```powershell
Copy-Item apps/web/.env.example apps/web/.env.local
```

Yang perlu diisi di `apps/api/.env`:

| Variabel | Isi |
|---|---|
| `DATABASE_URL` | `sqlserver://HOST:1433;database=mizuho;user=...;password=...;encrypt=true;trustServerCertificate=true` |
| `SHADOW_DATABASE_URL` | Sama, ke `mizuho_shadow` (hanya untuk `prisma migrate dev`) |
| `LEGACY_DATABASE_URL` | Database aplikasi lama (format sama) |
| `LEGACY_WRITE_ENABLED` | Fitur yang boleh menulis ke database lama, dipisah koma; `false` = tidak ada |
| `JWT_SECRET` | String acak minimal 32 karakter |
| `SEED_ADMIN_USERNAME`, `SEED_ADMIN_PASSWORD` | Admin lokal pertama |
| `WEB_ORIGIN` | Alamat web (CORS), default `http://localhost:3001` |

`trustServerCertificate=true` hanya untuk development.

### 3. Install, buat tabel, dan jalankan

```powershell
npm run install:all
```

```powershell
npm --prefix apps/api exec prisma migrate deploy
```

```powershell
npm --prefix apps/api run db:seed
```

```powershell
npm run dev:api
```

```powershell
npm run dev:web
```

| URL | Isi |
|---|---|
| http://localhost:3001 | Web (login dengan user aplikasi lama, atau admin lokal dari `SEED_ADMIN_*`) |
| http://localhost:4000/api/health | Cek API dan koneksi database |
| http://localhost:4000/api/docs | Swagger |

## Menjalankan dengan Docker (uji deploy lokal)

Satu image untuk API (`apps/api/Dockerfile`) dan satu untuk web (`apps/web/Dockerfile`, Next.js `output: "standalone"`).
Keduanya di-build dari akar repo. `docker-compose.yml` menjalankan keduanya:

- API di http://localhost:4100/api (Swagger: `/api/docs`).
- Web di http://localhost:3101.
- Port ini berbeda dengan server dev (4000/3001), jadi keduanya bisa jalan bersamaan.

```powershell
docker compose up --build -d
```

```powershell
docker compose logs -f api
```

```powershell
docker compose down
```

Env API dibaca dari `apps/api/.env` saat container jalan. Rahasia tidak masuk ke image: `.dockerignore` membuang file
`.env`, file kredensial lokal, dan `Docs/`. Web memakai `API_URL=http://api:4000/api`.

Container memakai database dan saklar `LEGACY_WRITE_ENABLED` yang sama dengan `.env`. Untuk server sungguhan, isi
env-nya sendiri dan ubah `WEB_ORIGIN` sesuai alamat web.

## Script

| Perintah (dari root) | Fungsi |
|---|---|
| `npm run install:all` | Install semua package dan build `packages/shared` |
| `npm run dev:api` | API mode watch |
| `npm run dev:web` | Web mode dev |
| `npm run build:shared` | Build ulang `packages/shared` setelah diubah |
| `npm run build` | Build shared, API, dan web |

| Perintah (di `apps/api`) | Fungsi |
|---|---|
| `npm run db:generate` | Generate Prisma Client setelah mengubah `schema.prisma` |
| `npm run db:migrate` | Buat dan jalankan migrasi (development) |
| `npm run db:studio` | Buka Prisma Studio |
| `npm run db:seed` | Buat role Admin & User dan admin lokal pertama (aman diulang) |
| `npm run db:import-legacy-users` | Salin user web aplikasi lama ke login Mizuho (uji coba; tambah `-- --apply` untuk menulis) |
| `npm run db:legacy-role-access` | Isi hak akses awal role dari aplikasi lama (uji coba; tambah `-- --apply`) |

Hentikan dev server sebelum `npm run build`, karena build menulis ulang `.next` dan `dist`.

## Login dan hak akses

- **Login** memakai user dan password aplikasi lama (dibaca saja; hanya tipe user web yang boleh masuk). Akun Mizuho
  dibuat atau diperbarui otomatis saat login. Kalau database lama tidak bisa dihubungi, dipakai salinan password
  terakhir (bcrypt) di Mizuho. Admin lokal Mizuho login lewat tabel Mizuho.
- API mengembalikan JWT; web menyimpannya di cookie httpOnly `mizuho_token`.
- Hak akses diatur per **key menu** (`packages/shared/src/menu.ts`): **Lihat** dan **Edit**, per role, di
  **Security → Hak Akses Role**. Role **Admin** selalu punya akses penuh.
- API menolak request tanpa hak dengan 403 (decorator `@Menu('<key>')`: GET = lihat, selain itu = edit). Sidebar hanya
  menampilkan menu yang boleh dilihat.

## Menulis ke database lama

Aturan tulis mengikuti kode aplikasi lama. Semua tulis lewat satu jalur (`LegacyDbService.update()`): hanya UPDATE/INSERT,
**tidak pernah DELETE**, dalam satu transaksi, dan ditolak bila fiturnya belum dibuka.

| Fitur | Saklar | Default |
|---|---|---|
| Edit Collectors & data ARH | `arh` di `LEGACY_WRITE_ENABLED` | off |
| Tambah/edit user lama | `users` | off |
| Mobile Setup (12 kunci aplikasi lama, value1 saja) | `mobile-setup` | off |
| Komentar Supervisor (syarat Approve LKH) | `lkh-comment` | off |
| Cancel Kwitansi & Cancel Approve | `cancel-receipt` | off |
| Reconcile & tukar Cash/Bank | `reconcile` | off |
| Approve LKH, Re Open Batch | Security → **Saklar Approve** (tabel Mizuho) | terkunci |
| Approve CC | Saklar Approve | terkunci |
| Approve SKT, Cancel SKT | Saklar Approve | terkunci |

- Fitur `.env` aktif setelah API di-restart. Saklar Approve dibuka/dikunci dari web, tercatat siapa dan kapan, dan dibaca
  ulang dari database sebelum setiap tulis.
- Selama saklar tertutup, tombolnya hanya menampilkan penjelasan dan tidak ada data yang diubah.
- Role juga perlu hak **Edit** pada menu fitur itu.
- Kolom password user lama tidak pernah diambil (kecuali saat cek login), dan nilai parameter rahasia di Mobile Setup
  tidak pernah dibaca.

## Menambah fitur

1. **Database Mizuho:** tambah model di `apps/api/prisma/schema.prisma` (model PascalCase, field camelCase, `@@map`/`@map`
   ke nama tabel/kolom), lalu `npm --prefix apps/api run db:migrate`.
2. **Menu & hak akses:** tambah key menu di `packages/shared/src/menu.ts`.
3. **API:** buat `apps/api/src/modules/<fitur>/` (module, controller, service, dto), beri `@Menu('<key>')`, daftarkan di
   `src/app.module.ts`. Endpoint list menerima `ListQueryDto` dan mengembalikan `{ data, total, page, pageSize }`.
4. **Shared:** type yang dipakai web dan API taruh di `packages/shared/src`, lalu `npm run build:shared`.
5. **Web:** buat halaman di `apps/web/app/(app)/`, cek hak dengan `getAccess(key)`, ambil data dengan `apiFetch`
   (`lib/api.ts`), tampilkan dengan `DataTable` (`components/data-table/`).
6. **Menulis ke database lama:** tambahkan nama fitur ke saklar, pakai `LegacyDbService.update('<fitur>', ...)`, dan cek
   aturannya dulu di analisa kode aplikasi lama (di `Docs/`, tidak di-commit).

## Keamanan

- Repo ini **publik**: jangan commit file `.env`, password, alamat server, data asli, atau dokumen internal di `Docs/`.
- Template konfigurasi ada di `apps/api/.env.example` dan `apps/web/.env.example`.
- Pakai login SQL Server dengan hak secukupnya; untuk database Mizuho sebaiknya login khusus yang hanya punya hak di
  database itu.
