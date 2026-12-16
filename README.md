# Mizuho

Monorepo aplikasi **Mizuho**: web Next.js, REST API NestJS, dan database Microsoft SQL Server, semuanya TypeScript.

> Status: **tahap awal**. Sudah ada login, user, dan role dengan hak akses per menu; fitur bisnis belum dibuat.

## Tech stack

| Lapisan | Teknologi |
|---|---|
| Web | Next.js 16 (App Router), port **3001** |
| UI | Tailwind CSS 4, shadcn/ui (base-nova), TanStack Table (Data Table), react-hook-form + zod |
| API | NestJS 12, class-validator, Swagger, port **4000** |
| ORM | Prisma 7 + `@prisma/adapter-mssql` |
| Database | Microsoft SQL Server |
| Kode bersama | `packages/shared` (`@mizuho/shared`) |

Detail dan konvensi kode: [Docs/tech-stack.md](Docs/tech-stack.md).

## Arsitektur

```
Browser
  │
  ▼
Next.js  (apps/web)      halaman & UI; tidak pernah mengakses database langsung
  │  REST / JSON
  ▼
NestJS   (apps/api)      business logic, validasi, REST API (/api, Swagger di /api/docs)
  │  Prisma Client
  ▼
SQL Server               data aplikasi
```

## Struktur folder

```
Mizuho/
├── apps/
│   ├── api/                  # NestJS
│   │   ├── prisma/schema.prisma
│   │   └── src/
│   │       ├── common/       # ListQueryDto, filter error DB, serializer
│   │       ├── prisma/       # PrismaService + adapter SQL Server
│   │       └── modules/      # 1 folder per fitur (belum ada)
│   └── web/                  # Next.js
│       ├── app/              # halaman: (app)/ butuh login, login/, logout/
│       ├── components/ui/    # komponen shadcn/ui
│       ├── components/data-table/
│       └── lib/              # apiFetch, listQuery
├── packages/shared/          # type/DTO bersama web & api
├── Docs/                     # dokumentasi
└── tools/                    # script pendukung
```

## Menjalankan di lokal

### Kebutuhan

- Node.js 22+ dan npm
- SQL Server (Express/Developer lokal, Docker `mcr.microsoft.com/mssql/server`, atau server) dengan
  **SQL Server Authentication** dan **TCP/IP** aktif

### 1. Siapkan database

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

Lalu buat tabel dari migrasi yang ada, dan isi role + admin pertama (setelah `.env` diisi, langkah 2):

```powershell
npm --prefix apps/api exec prisma migrate deploy
```

```powershell
npm --prefix apps/api run db:seed
```

### 2. Isi file env

Salin file contoh, lalu isi nilainya (file `.env` tidak di-commit):

```powershell
Copy-Item apps/api/.env.example apps/api/.env
```

```powershell
Copy-Item apps/web/.env.example apps/web/.env.local
```

Format `DATABASE_URL` di `apps/api/.env`:

```
sqlserver://localhost:1433;database=mizuho;user=mizuho_app;password=GANTI;encrypt=true;trustServerCertificate=true
```

`trustServerCertificate=true` hanya untuk development.

Isi juga `JWT_SECRET` (string acak minimal 32 karakter) dan `SEED_ADMIN_PASSWORD` (password admin pertama).

### 3. Install dan jalankan

```powershell
npm run install:all
```

```powershell
npm run dev:api
```

```powershell
npm run dev:web
```

| URL | Isi |
|---|---|
| http://localhost:3001 | Web (login dengan user `admin` + `SEED_ADMIN_PASSWORD`); beranda menampilkan status sistem |
| http://localhost:3001/test | Halaman uji: tambah, cari, sort, dan hapus data tabel `TestItem` |
| http://localhost:3001/security/users | Kelola user |
| http://localhost:3001/security/role-access | Atur hak akses role per menu |
| http://localhost:4000/api/health | Cek API dan koneksi SQL Server |
| http://localhost:4000/api/docs | Swagger |

## Menjalankan dengan Docker (uji deploy lokal)

Satu image untuk API (`apps/api/Dockerfile`) dan satu untuk web (`apps/web/Dockerfile`, Next.js `output: "standalone"`).
Keduanya di-build dari akar repo. `docker-compose.yml` menjalankan keduanya:

- API di http://localhost:4100/api (Swagger: `/api/docs`).
- Web di http://localhost:3101.
- Port ini berbeda dengan server dev (4000/3001), jadi keduanya bisa jalan bersamaan.

```bash
docker compose up --build -d   # build lalu jalankan
docker compose logs -f api     # lihat log
docker compose down            # hentikan
```

Env API dibaca dari `apps/api/.env` saat container jalan. Rahasia tidak masuk ke image: `.dockerignore` membuang
`.env`, `mizuho_main.txt` dan `Docs/`. Web memakai `API_URL=http://api:4000/api`.

Container memakai database yang sama dengan `.env`, termasuk database aplikasi lama (produksi), dan saklar
`LEGACY_WRITE_ENABLED` yang sama. Untuk server sungguhan, isi env-nya sendiri, dan ubah `WEB_ORIGIN` sesuai alamat web.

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
| `npm run db:migrate` | Buat dan jalankan migrasi (database baru) |
| `npm run db:pull` | Ambil struktur dari database yang sudah ada |
| `npm run db:studio` | Buka Prisma Studio |
| `npm run db:seed` | Buat role Admin & User dan user admin pertama (aman diulang) |

## Login dan hak akses

- Login di `/login`. API mengembalikan JWT; web menyimpannya di cookie httpOnly `mizuho_token` (tidak bisa dibaca
  JavaScript). Password disimpan sebagai hash bcrypt.
- Semua endpoint API butuh login, kecuali yang ditandai `@Public()` (`/auth/login`, `/health`).
- Hak akses diatur per **key menu** (`packages/shared/src/menu.ts`): **Lihat** dan **Edit**, per role, di
  **Security → Hak Akses Role**. Role **Admin** selalu punya akses penuh dan tidak bisa dihapus.
- Sidebar hanya menampilkan menu yang boleh dilihat; API menolak request tanpa hak dengan 403
  (decorator `@Menu('<key>')`: GET = lihat, selain itu = edit).
- User yang dinonaktifkan atau dihapus langsung tidak bisa memakai sesinya lagi.

Hentikan dev server sebelum `npm run build` (build menulis ulang `.next` dan `dist`).

## Database aplikasi lama (modul Dashboard, Supervisor, Cashier, Report, Administrator, Mobile Setup)

Menu **Dashboard** (Daily Target, Collector Performance, LKH History, Daily Monitoring, National Monitoring),
**Supervisor** (Collector Monitoring, Approve LKH, Approve CC, Approve SKT, Collector Position, Documents,
Cancel Kwitansi), **Cashier** (Reconcile), **Report** (7 laporan, bisa diunduh sebagai Excel) dan **Administrator** (User Access Manager, Area Recovery Head, Cancel Approve) membaca langsung
database aplikasi mobile collection yang lama, lewat `LEGACY_DATABASE_URL` di `apps/api/.env`. Tanpa variabel itu,
halaman-halaman ini menampilkan pesan "Database aplikasi lama belum diatur" dan
menu lain tetap jalan.

- **Baca saja.** `apps/api/src/legacy/legacy-db.service.ts` hanya menjalankan `SELECT`/`WITH`; Mizuho tidak pernah
  menjalankan migrasi ke database itu. Approve, validasi, input rekon kasir, dan pengelolaan user lama masih dikerjakan
  di aplikasi lama.
- Tombol **Approve LKH** sudah lengkap tapi terkunci: selama `LEGACY_WRITE_ENABLED=false` di `apps/api/.env`, klik hanya
  menampilkan pesan "belum diaktifkan" dan tidak ada yang ditulis. Untuk mengaktifkan: ubah ke `true`, restart API, dan beri
  role hak **ubah** pada menu Approve LKH. Approve mengirim hasil LKH ke sistem inti (lewat job di server lama).
- User Access Manager tidak pernah mengambil kolom password user lama.
- **Login** memakai user dan password aplikasi lama (`mc_mst_users`, baca saja). Akun Mizuho dibuat/diperbarui otomatis
  saat login pertama; kalau database lama tidak bisa dihubungi, dipakai salinan password terakhir di Mizuho. Admin lokal
  Mizuho tetap login lewat tabel Mizuho. Ganti password user aplikasi lama tetap di aplikasi lama.
- Salin user web aplikasi lama ke login Mizuho: `npm --prefix apps/api run db:import-legacy-users` (uji coba, hanya
  menghitung), lalu tambahkan `-- --apply` untuk menulis. Password lama langsung di-hash bcrypt dan tidak pernah
  ditampilkan. User tanpa password teks dibuat nonaktif (perlu reset). Role baru belum punya akses menu: atur di
  Security → Hak Akses Role, atau isi awal dengan `npm --prefix apps/api run db:legacy-role-access -- --apply`
  (lihat saja; menimpa akses 8 role itu). Aman diulang: username yang sudah ada dilewati.
- Mobile Setup: parameter aplikasi HP (`mc_mst_mobile_setup`), baca saja; nilai key berisi PASSWORD/TOKEN/SECRET tidak
  pernah diambil dari database.
- Dashboard: target = kontrak & AMBC di LKH, realisasi = hasil kunjungan & pembayaran; status HP dan durasi aktif dari
  log aktivitas aplikasi HP (`mc_task_log`). Tanpa tanggal dipakai tanggal LKH terakhir yang ada datanya.
- Laporan didefinisikan sekali di `packages/shared/src/reports.ts` (filter + kolom); tabel di web dan file Excel
  (`GET /api/reports/:slug/export`, maks. 50.000 baris) memakai definisi dan query yang sama. Gambar foto belum
  ditampilkan karena file fotonya ada di server aplikasi lama.
- Pakai login SQL Server dengan role `db_datareader` saja, jangan login admin.
- Struktur tabel dan pemetaan ke halaman: `Docs/struktur-database-lama.md` (tidak di-commit).
- Hak akses tiap halaman diatur per role seperti menu lain (key `dashboard-*`, `mobile-setup`, `collector-monitoring`, `approve-lkh`, …,
  `cashier-reconcile`, `report-*`, `legacy-users`, `arh`, `cancel-approve`).

## Menambah fitur

1. **Database:** tambah model di `apps/api/prisma/schema.prisma` (model PascalCase, field camelCase, `@@map`/`@map`
   ke nama tabel/kolom), lalu `npm run db:migrate`.
2. **Menu & hak akses:** tambah key menu di `packages/shared/src/menu.ts`.
3. **API:** buat `apps/api/src/modules/<fitur>/` berisi `<fitur>.module.ts`, `.controller.ts`, `.service.ts`, dan
   `dto/`, beri `@Menu('<key>')` di controller, lalu daftarkan module di `src/app.module.ts`. Endpoint list menerima `ListQueryDto` dan mengembalikan
   `paginated(data, total, query)` → `{ data, total, page, pageSize }`.
4. **Shared:** type yang dipakai web dan API taruh di `packages/shared/src`, lalu `npm run build:shared`.
5. **Web:** buat halaman di `apps/web/app/(app)/` (otomatis butuh login), cek hak dengan `getAccess(key)`, ambil data dengan `apiFetch` (`lib/api.ts`), tampilkan dengan
   `DataTable` (`components/data-table/`) memakai parameter dari `listQuery` (`lib/list-params.ts`).

## Keamanan

- Repo ini **publik**: jangan commit file `.env`, password, atau data asli.
- Template konfigurasi ada di `apps/api/.env.example` dan `apps/web/.env.example`.
