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
  (`API_URL`, JWT cookie `mizuho_token` once auth exists). UI components in `components/ui` were copied from Smlgroupid.
- `packages/shared/` — `@mizuho/shared` (ESM); rebuild with `npm run build:shared` after edits.

## Not decided yet

Business features, auth/roles, production server and its access rules. Ask the user before assuming them.
