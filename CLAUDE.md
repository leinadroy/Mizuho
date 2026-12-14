# Mizuho

## Tech stack

Next.js (web) + NestJS (API) + Tailwind + shadcn/ui (base-nova) + Data Table (TanStack) + Prisma 7 + Microsoft SQL Server,
all TypeScript. Details and conventions: `Docs/tech-stack.md` — follow it for any new app code. Setup: `README.md`.
The structure follows `C:\VibeCode\Smlgroupid` (same patterns for API modules, `apiFetch`, `DataTable`, `listQuery`), but
the database is SQL Server, not MariaDB, and there is no legacy schema to preserve yet.

## Layout

- `apps/api/` — NestJS 12 (ESM, imports end in `.js`), port 4000, global prefix `/api`, Swagger at `/api/docs`.
  Prisma client generated to `src/generated/prisma` (git-ignored; `postinstall`/`prebuild` run `prisma generate`).
  `src/prisma/adapter.ts` passes `DATABASE_URL` (`sqlserver://…`) straight to `PrismaMssql`.
  Lists: `ListQueryDto` + `paginated()` → `{ data, total, page, pageSize }`; SQL Server paging needs an `orderBy`.
- `apps/web/` — Next.js 16, port 3001. Never talks to the DB: server code calls the API via `lib/api.ts`
  (`API_URL`, JWT from the httpOnly cookie `mizuho_token`). UI components in `components/ui` were copied from Smlgroupid.
- `packages/shared/` — `@mizuho/shared` (ESM); rebuild with `npm run build:shared` after edits.

## Auth and roles

- Tables `AppUser`, `AppRole`, `AppRoleAccess` (Prisma `User`, `Role`, `RoleAccess`). Passwords are bcrypt.
- API: global `JwtAuthGuard` (everything needs a Bearer token unless `@Public()`) and `MenuAccessGuard`
  (`@Menu('<key>')`: GET = view, other methods = edit). Keys live in `packages/shared/src/menu.ts`; adding a menu
  entry adds it to the access matrix. Role `Admin` (`SUPER_ROLE`) always has full access and can't be renamed/deleted.
- Web: `proxy.ts` sends visitors without the `mizuho_token` cookie to `/login`; pages under `app/(app)/` call
  `getAccess(key)` and render `<Forbidden />` when not allowed. Logout is POST only.
- `npm --prefix apps/api run db:seed` creates roles Admin/User and the first admin from `SEED_ADMIN_*` in
  `apps/api/.env`. Never print or type that password; the user logs in themselves.

## Local database

SQL Server 2014 Express on the laptop (`.\SQLEXPRESS`, TCP 1433, mixed mode), databases `mizuho` and `mizuho_shadow`
(for `prisma migrate dev`), login `mizuho_app`. Node can't do its old TLS, so the local URL uses `encrypt=false`.

## Not decided yet

Business features, production server and its access rules. Ask the user before assuming them.
