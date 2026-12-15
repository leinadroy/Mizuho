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
- Login checks the legacy user table first (`modules/auth/legacy-login.ts`, decided 2026-12-16), read only:
  `mc_mst_users.user_id` + `user_pwd` (plaintext, compared constant-time) or `encrypted_pwd` (MD5 hex, format assumed).
  Only `LEGACY_WEB_USER_TYPES` (packages/shared) may log in; `user_status='N'` or `failed_attempt >= MAX_FAILED_ATTEMPT`
  (from `mc_mst_mobile_setup`) are refused. On success the AppUser is created/updated (role = user_type, bcrypt copy of
  the password). Not a legacy user (e.g. local admin) → AppUser check. Legacy DB unreachable or slower than 5 s →
  AppUser bcrypt copy.
  Nothing is written to the legacy DB (no failed_attempt, webmon_session or MB_TRX_USR_LOG). Legacy users can't change
  their password in Mizuho.
- Web: `proxy.ts` sends visitors without the `mizuho_token` cookie to `/login`; pages under `app/(app)/` call
  `getAccess(key)` and render `<Forbidden />` when not allowed. Logout is POST only.
- `npm --prefix apps/api run db:seed` creates roles Admin/User and the first admin from `SEED_ADMIN_*` in
  `apps/api/.env`. Never print or type that password; the user logs in themselves.

## Mizuho database

Since 2026-12-15 (user's request) the Mizuho database `mizuho` lives on the legacy SQL Server 2016 host (same host/port
as `LEGACY_DATABASE_URL`), as its own database, separate from the legacy one. `DATABASE_URL` uses the legacy login for
now (it is sysadmin there; a dedicated `mizuho_app` login with rights on `mizuho` only is still to be made by the user/DBA).
Schema changes there: `prisma migrate deploy`. It is shared: users, role access and the Saklar Approve switches apply to
everyone using it.
The laptop's SQL Server 2014 Express (`.\SQLEXPRESS`, TCP 1433, login `mizuho_app`, `encrypt=false` because Node can't do
its old TLS) keeps the old `mizuho` copy as a backup (its URL is commented in `.env`) and `mizuho_shadow` for
`prisma migrate dev` (`SHADOW_DATABASE_URL`).

## Legacy database (Dashboard, Supervisor, Cashier, Report, Administrator and Mobile Setup modules)

- `LEGACY_DATABASE_URL` points at the old mobile-collection database (SQL Server 2016). `src/legacy/legacy-db.service.ts`
  is a separate, lazily created PrismaClient: `query()` runs SELECTs only, `update()` is the one guarded write path;
  `page()` wraps a SELECT with COUNT + OFFSET/FETCH and whitelisted sort aliases. Never migrate it; never write except through `update()`.
- Tables live in schemas `dbo`, `inoutbnd` (`vmf_out_*` from core, `vmf_in_*` from phones), `mjp`; no foreign keys.
  Notes: `Docs/struktur-database-lama.md`, `Docs/modul-aplikasi-lama.md` (both kept out of git: internal details).
- Return dates as text with the `dt()`/`d()` helpers (they also blank GeneXus' empty date 1753-01-01; test with
  `hasDate()`), so they are not shifted by time zones; web formats them with `fmtLocal`/`fmtDate`. Columns without indexes (e.g. `ldv_no` in `mc_trn_photo`, `vmf_trn_rvcoll_comment`) are only
  queried for the rows of the current page.
- Legacy writes are limited to the features below. All legacy writes go through `LegacyDbService.update(feature, …)` (UPDATE/INSERT only, never DELETE, one transaction). It refuses unless the feature
  is listed in `LEGACY_WRITE_ENABLED` in `apps/api/.env` (comma list: `arh`, `mobile-setup`, `users`, `cancel-receipt`,
  `reconcile`, `approve-cc`, `approve-skt`, `approve-lkh`; `true` = all, `false` = none). Local value: `arh,mobile-setup,users`
  (user, 2026-12-15). cancel-receipt and reconcile stay off (their rules were inferred from data, not confirmed by the
  legacy vendor): never turn them on or test a real write without the user saying so.
  Approve LKH/CC/SKT are NOT in `.env`: their switch is the Mizuho table `AppWriteSwitch` (Prisma `WriteSwitch`, no row =
  locked), toggled with Buka/Kunci at Security → Saklar Approve (`/security/write-switches`, menu key `write-switches`,
  API `GET/PUT /write-switches/:feature`, `legacy/write-switch.service.ts`; who/when is stored and logged). The cache is
  re-read from the DB right before every write. Default locked; never open one (or test a real approve) unless the user
  says so.
  Web: `lib/write-mode.ts` (`writeMode(statusPath, canEdit)` → off / no-access / on) + `components/legacy-write-dialog.tsx`.
  - Approve CC / SKT: `POST /supervisor/cc/approve` {ccId, contractNo} and `POST /supervisor/skt/approve`
    {sktNo, collateralNo} set Val_Status='VAL', Data_Status='HOLD' (+lastupdate_by/timestamp) on
    `inoutbnd.vmf_in_cc_detail` / `vmf_in_skt_collateral`, like Approve LKH; VMF_INBOUND_CC / VMF_INBOUND_COLLATERAL then
    send them to core. SKT only when NEED APPROVAL. Status via `GET /supervisor/{cc,skt}/write-status`.
  - Cancel Kwitansi (`modules/supervisor/receipt-cancel.service.ts`), key = LKH + contract in `vmf_trn_rvcoll_comment`:
    SPV `POST /supervisor/receipts/cancel` (active, not reconciled) → cancel_request='1', date_request, spv_nik,
    SPV_comments, date_approve/date_reject cleared. Admin `POST /administrator/cancel-requests/decide`: approve →
    cancel_request='2', date_approve, ADM_NIK (receipt no longer PAY in VMF_INBOUND_LKH); reject (comment required) →
    cancel_request='', date_reject, ADM_NIK. Comments of the admin go to cancelled_comments.
  - Reconcile (`POST /cashier/reconcile` {lkhNo, contractNo, amount, note}): INSERT `vmf_trn_reconcile` with Cashier_No =
    the OPEN core cashier session (`vmf_out_cashier`, cashier_no starts with the LKH branch; the user's own first),
    Value_Date/created_date now, col_nik = LKH collector, Cash_Amount = amount, diff_value = receipt amount (int),
    Receipt_No, Remarks = note, Parameter='Reconcile', Data_Status='HOLD', created_by = username. Refused for cancelled /
    cancel-requested / already reconciled receipts. VMF_INBOUND_PAYMENT sends it once the LKH is App_Status='APP' and
    adds "selisih dan perlu reversal" when Cash_Amount <> diff_value.
  - Mobile Setup: `PUT /mobile-setup/:key` {value1, value2, value3} (edit right on `mobile-setup`), checked per kind
    (`checkSettingValue`), sets lastupdate_timestamp; secret keys can't be changed; no new keys.
  - User Access Manager (`modules/administrator/legacy-users.service.ts`): `POST /administrator/users` adds a user for an
    employee in `vmf_mst_employee` without one (user_id = coll_nik = NIK, name/branch from the master, password =
    DEFAULT_PASSWORD copied inside the INSERT so Mizuho never reads it); `PUT /administrator/users/:userId` edits name,
    email, branch, phone, jabatan, role, supervisor (SPV/ARH, or the one already on record), status;
    `POST …/reset-failed` sets failed_attempt = 0. Email "-" is accepted (96 legacy users use it).
  - Approve LKH: `POST /supervisor/lkh/:lkhNo/approve` (edit right on `approve-lkh`) sets App_Status='APP',
    Data_Status='HOLD', lastupdate_by = Mizuho username (20 chars), lastupdate_timestamp, only for close_batch='Y' and
    not yet APP; a legacy job then sends it to core IFIN. Locked by default (Saklar Approve); never open it or test a
    real approve without the user saying so. Web: `GET /supervisor/write-status` picks the button mode (off / no-access / on).
  - Edit Collectors ARH: `GET /administrator/arh/:nik/collectors` lists only the CRCs now under that ARH;
    `PUT /administrator/arh/:nik/collectors` (edit right on `arh`) takes the NIKs that stay. Removed ones get
    spv_nik/spv_name blanked plus lastupdate_by/timestamp. Remove only (user, 2026-12-15): a NIK not already under the
    ARH is refused, so nothing is added or moved from another ARH. Web: `administrator/arh/[nik]/edit`.
  - Edit ARH data: `PUT /administrator/arh/:nik/profile` (edit right on `arh`, feature `arh`) updates coll_name, email_addr,
    empl_branch (must exist in vmf_mst_branch), mobile_phone, jabatan and user_status (inactive = 'N'; active keeps ''/NULL,
    'N' becomes ''). A new name is also written to spv_name of users with spv_nik = the ARH. NIK, user_id, user_type and
    passwords are never changed. Web: `administrator/arh/[nik]/profile` (Edit button next to Edit Collectors).
  Never select the password columns of `mc_mst_users` (`user_pwd`, `encrypted_pwd`), with two exceptions: the login check above and
  `apps/api/scripts/import-legacy-users.ts` (`npm --prefix apps/api run db:import-legacy-users [-- --apply]`) copies the
  web users (ADM, ADMHO, AMH, ARH, BRO, CSH, SPU, SPV) into AppUser, one role per legacy type (no menu access). `user_pwd`
  is plaintext and goes straight into bcrypt; users without it (MD5 only) or with status `N` are created inactive.
  Existing usernames are skipped. Never print password values.
  Their starting menu access (view only, plus edit on `arh`, `mobile-setup`, `legacy-users` for SPU/ADM/ADMHO; no Security) comes from `scripts/legacy-role-access.ts`
  (`db:legacy-role-access [-- --apply]`, overwrites only those 8 roles); legacy access is hard-coded in GeneXus, so the
  mapping was agreed with the user, not copied.
- Web pages load filter options and the list together with `loadList`/`loadAdminList` from `lib/legacy-list.tsx`
  (extra response fields such as `summary` via the second type parameter).
- Cashier reconcile = receipts in `vmf_trn_rvcoll_comment` joined to `vmf_trn_reconcile` on LKH + contract.
- Reports: one definition per report in `packages/shared/src/reports.ts` (filters, columns = SQL aliases); the API
  builder lives in `modules/reports/reports.service.ts`, the web uses one dynamic page `app/(app)/reports/[slug]`.
  Excel comes from the API (exceljs) and is proxied by `reports/[slug]/export/route.ts`. Photo kinds are told apart
  by `photo_id` prefix (`foto_cc`/`poa_cc` = CC, `foto_repo` = SKT, rest = visit); SKT photos also in `mjp.mjp_photo`.
- Dashboard (`modules/dashboard`): target = LKH contracts/AMBC, actual = visits (`vmf_in_lkh_detail`) and payments;
  HP status from `mc_task_log` task codes (T_01 login, T_02 pull, T_04 push, T_05 close batch). Charts are plain HTML
  bullet bars (`components/dashboard/bullet-bars.tsx`, one series colour + grey target track), no chart library.
  Server components pass the number format by name, not as a function.
- Mobile Setup: key/value table `dbo.mc_mst_mobile_setup`; labels and groups in `packages/shared/src/mobile-setup.ts`.
  Values of keys matching `SECRET_KEY_PATTERN` (PASSWORD, TOKEN, …) are never selected, only flagged `masked`.
- Logo: `apps/web/public/mizuho-logo.png` (from the legacy login page, background made transparent), via `components/logo.tsx`;
  `proxy.ts` lets `*.png`/`*.jpg` through without login. The login page copies the legacy login: background
  `public/login-bg.jpg` (legacy `LoginImage.jpg`), Poppins via `next/font/google`, white 400px panel with cyan border/glow,
  underlined inputs, small cyan Login button. No captcha or "Lupa Password?" link (Mizuho has no such feature yet).
- SQL Server 2016: no `STRING_AGG`, `CONCAT_WS`, `TRIM`; `mc_trn_coll_pos` (1.7M rows) is indexed by `coll_code` only.

## Not decided yet

Business features, production server and its access rules. Ask the user before assuming them.
