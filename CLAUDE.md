# Contents Report — Claude Code Instructions

## Project Overview
Self-hosted, single-container fork of the asset-tracking web app, at `~/projects/contents-report`.

**Stack:** Next.js 14 App Router, TypeScript, Tailwind CSS, Prisma 7 + **SQLite** (`@prisma/adapter-better-sqlite3`), NextAuth.js v5, Radix UI, **local file storage** (`public/uploads/`).

This is a standalone, self-hosted fork of an asset-tracking web app. It has **no Vercel, no Supabase/Neon, no Stripe/billing/plans/quotas, no Upstash/Redis, no Sentry/PostHog/analytics, no SaaS legal pages** — everything runs inside one Docker container.

**Running:**
- **Container (prod):** `docker compose up --build` (published multi-arch image: `.github/workflows/docker.yml` → GHCR). The image is Debian slim **without a compiler** (native modules are built in the `base`/`builder` stages, dev deps pruned), runs under `tini -g`, has a `HEALTHCHECK` on `/api/version`, and the entrypoint starts as root only to fix ownership of `/app/data` (+ `.next`, legacy `public/uploads`) for `PUID`/`PGID` (default 1000) before re-executing itself via `setpriv` — **the app never runs as root**; anything run with `docker exec` that writes data must drop privileges the same way. The entrypoint migrates the active inventory if there is one (`scripts/migrate-active.mjs`), starts the cron scheduler (`scripts/cron.mjs`), then `next start`. No database is needed to start — the first visitor completes `/setup`. **One volume, no env:** everything persistent is in `db-data` → `/app/data` (inventory DBs, `config.json`, `backups/`, `uploads/` — `public/uploads` is symlinked to `data/uploads` by the entrypoint unless a legacy volume is mounted there — and the generated `.auth-secret`).
- **Local dev:** `npm run dev` (no `.env` needed — the npm `dev`/`start` scripts run `scripts/ensure-secret.mjs`). Inventories live in `./data` (or `DATA_DIR`); an existing `data/app.db` is adopted automatically, otherwise `/setup` creates one.
- After any code change, verify with `npm run build`.

---

## Build & Deploy Workflow
```bash
# verify the change compiles
npm run build

# run / rebuild the container
docker compose up --build          # add -d to detach
# multi-arch image (x86 + ARM); bake the git SHA so /api/version reports it (e.g. "1.0.3+abc1234"):
docker buildx build --platform linux/amd64,linux/arm64 \
  --build-arg GIT_SHA=$(git rev-parse --short HEAD) \
  -t contents-report:latest .
```
There is no separate `develop`/`main` + Vercel flow — this is a single repo you build and run yourself. Commit after every completed task.

---

## Key Architecture

- **Auth:** NextAuth v5 JWT sessions, **username/password only** (Credentials provider; accounts are identified by a unique `username`, no email). The Prisma field `User.username` is `@map`'d to the legacy `email` column. `session.user.username` carries it. Users can change their own username (Settings → Account); admins set them at create time. `auth()` in server components/routes, `useSession()` in client components. Middleware uses `getToken` (not `auth`) to avoid Edge Runtime issues.
- **Database / inventories:** Prisma 7 with the **better-sqlite3 driver adapter**. Each *inventory* is its own SQLite file in the data dir (`DATA_DIR`, default `./data`); the active one is recorded in `<data>/config.json` (`src/lib/db-config.ts`, mirrored for plain-Node scripts in `scripts/lib/active-db.mjs` — resolution: config → legacy `DATABASE_URL` inside the data dir → `data/app.db` → none). `prisma` (`src/lib/prisma.ts`) is a proxy bound to the active inventory and throws `NoDatabaseError` when none is configured; `resetPrismaClient()` drops the connection. Inventory ops live in `src/lib/db-admin.ts` (create / switch / import / export / delete, all serialised by `withInventoryLock`; migrations run via the Prisma CLI per file, `migrateDb`). Switching or restoring **must** call `purgeInventoryCaches()` (cached pages are keyed by user id, and an account can exist with the same id in several inventories) and `invalidateAnthropicCache()` (settings are per inventory). `prisma.config.ts` still reads `DATABASE_URL` — only for the CLI (`migrate dev` locally; the app passes it explicitly when migrating). Schema changes: `npx prisma migrate dev --name <x>` against a dev file.
- **Uploads:** Local files in `public/uploads/` (on a Docker volume). Magic-byte verification, UUID filenames, path-traversal guards, and `sharp` resize/thumbnail in `src/lib/upload.ts`. `/uploads/` is **excluded from middleware** so images load for everyone (incl. unauthenticated public share pages).
- **Scheduling:** `scripts/cron.mjs` (node-cron) replaces Vercel Cron — runs `backup` (02:00 UTC) and `cleanup-staged` (03:00 UTC), authenticating with `CRON_SECRET`. `docker-entrypoint.sh` generates a random `CRON_SECRET` per container start if none is set (both processes inherit it). Outside the container (`npm run dev`) there is no scheduler.
- **Logging:** `console.error` for unexpected errors only. Request logging comes from `scripts/server.mjs` (Next wrapped in a plain HTTP server; used by the container and `npm start`): `LOG_LEVEL=error` (default, 5xx), `info` (+4xx), `debug` (every request with status + ms). Use `debug` when testing flows — 4xx/404 lines expose broken client calls (e.g. a component fetching an owner-only route for a sharee). No custom logger — container stdout is captured by `docker logs`.
- **Validation:** Shared validators at `src/lib/asset-validators.ts` — `validateFieldLength`, `parsePositiveFloat`, `validatePropertyOwnership`, `EMAIL_REGEX`, `ASSET_CONDITIONS`. Pure tag helpers are in `src/lib/tags.ts` (client-safe).
- **Rate limiting:** In-memory per-key window at `src/lib/rate-limit.ts` (fine for one container). Applied to login/uploads/AI calls/state-changing routes. Key by **user id after auth** (`resolved.callerId`), never by `x-forwarded-for` (client-spoofable).
- **AI key & client:** the Anthropic API key is an **admin-only setting** (Admin → AI Models, `AnthropicKeyCard`), stored AES-256-GCM encrypted in `AppSettings.anthropicApiKeyEnc` (`src/lib/secrets.ts`, key derived from `AUTH_SECRET`). `ANTHROPIC_API_KEY` env is only a fallback. Use `await getAnthropicClient()` / `getAnthropicApiKey()` (`src/lib/anthropic.ts`, cached; `setAnthropicApiKey()` invalidates) — return 503 with `AI_NOT_CONFIGURED` when null. **Only `src/lib/anthropic.ts` may read `anthropicApiKeyEnc`**; `getAppSettings()` and the settings API `omit` it, and the key is never sent to the client (status only: configured/source/last4). Don't construct/throw at module scope.
- **Cron auth:** `isAuthorizedCron(req)` (`src/lib/cron-auth.ts`) — timing-safe `CRON_SECRET` bearer check.
- **Upload errors:** throw `UploadError` for user-facing validation; return `uploadErrorMessage(err)` so internal fs/sharp errors aren't leaked.
- **Releases & version:** the version is `package.json`'s (`NEXT_PUBLIC_APP_RELEASE`; `NEXT_PUBLIC_APP_VERSION` adds `+<sha>`). Bumping it and pushing `main` makes `release.yml` tag `v<version>` + a GitHub release, and `docker.yml` publish `ghcr.io/budgets-au/contents-report:<version>` (amd64 + arm64). The sidebar footer (`VersionFooter` in `sidebar.tsx`, helpers in `src/lib/release.ts`) links the running version to its release notes and shows **New release** when `/api/version-check` (signed-in; anonymous GHCR tag list, cached 1 h, 5 s timeouts) finds a newer semver tag. The public repo is a flat, scrubbed export — never push this repo's history to it. Dependabot PRs (`.github/dependabot.yml`) and CI (`ci.yml`: build, tsc, lint, `npm test`) run there; merged PRs land only on the public `main`, so cherry-pick them into this repo before the next publish or that publish reverts them. Licence: PolyForm Noncommercial 1.0.0.
- **i18n / RTL:** every user-facing string is in `messages/*.json` (8 locales, identical key sets; shared words in `common.*`, item field labels in `fields.*`, camera dialogs in `camera.*`). The locale comes from the user's setting → `locale` cookie → `Accept-Language` (`negotiateLocale`). Arabic is right-to-left (`isRtlLocale`, `<html dir>`): use logical Tailwind classes (`ms-/me-/ps-/pe-/start-/end-/text-start/text-end/border-s/rounded-e…`), never `ml-/mr-/left-/right-/text-left`, except for centring (`left-1/2 -translate-x-1/2`); add `rtl:` variants for `translate-x` toggles and `rtl:rotate-180` on directional chevrons/arrows.
- **Caching:** `next/cache` `revalidateTag` with `userAssetsTag(userId)` etc. (`src/lib/cache.ts`). Works with Next's filesystem cache in a single container.

---

## SQLite Gotchas (differ from the Postgres original)
SQLite via Prisma does **not** support several Postgres features. When editing DB code:
- **No enums** — `condition`, `role` (property shares), and AI `feature` are plain `String` columns. Validate `condition` against `ASSET_CONDITIONS` (`src/lib/asset-validators.ts`, and the client-side copy in `src/lib/utils.ts`).
- **No scalar arrays** — `Asset.tags` is a **JSON-encoded string**. Use `serializeTags()` on write and `parseTags()` on read (both in `src/lib/tags.ts`; re-exported from `asset-validators.ts`). Parse at every API/server-component boundary before handing tags to client components.
- **No `{ has: tag }`** (Postgres array op) — filter tags with `where.tags = { contains: '"' + tag + '"' }` (quotes prevent prefix/suffix collisions).
- **No `mode: "insensitive"`** — omit it; SQLite `contains`/`LIKE` is already case-insensitive for ASCII.
- **No `skipDuplicates`** on `createMany` — guard with an existence check instead.
- **No raw Postgres SQL** (`array_append`, `= ANY`, `unnest`, `gen_random_uuid()`) — do read-modify-write in app code (see `src/app/api/assets/tags/**` and `batch/route.ts`).

---

## Feature Map

### Assets
- CRUD with photos, receipts/documents, purchase info, warranty, location, serial number
- Categories stored as plain strings (display names like "Electronics", not enums)
- Conditions: `NEW | EXCELLENT | GOOD | FAIR | POOR` (String column, validated in app)
- Tags: JSON string on the Asset model (see SQLite Gotchas), managed via `/api/assets/tags` routes

### Tag System
- Tags: lowercase, max 50 chars, max 20 per asset (`sanitizeTagArray`), stored as a JSON array string
- Tag colours stored in localStorage as hex strings (`src/lib/tag-colors.ts`)
- `tagColor(tag)` returns hex — use `style={{ color: hex }}`, not Tailwind classes
- Tag settings page: search, sorted by asset count, spectrum colour picker

### AI Identification (`/api/identify`)
- Uses Anthropic vision (model from `AppSettings.identifyModel`, default `claude-haiku-4-5-20251001`) to identify items from photos
- Categories returned as display names ("Electronics", "Furniture"), NOT uppercase enums
- Requires an Anthropic API key (admin setting, or `ANTHROPIC_API_KEY` fallback). **No usage quota** (self-hosted = unlimited); usage is still logged for admin visibility
- Staged local images are read from disk and inlined as base64 via `readLocalUpload` (Anthropic can't fetch a local path)

### Properties & onboarding
- **Terminology:** in the UI and user docs a `Property` is a **Location** (a place: home, shed, office, storage unit) and a `PropertyLocation` / `Asset.location` is a **Room** (an area inside it). Hierarchy: Workspace › Location › Room › Item. Code, models, API paths (`/api/properties`, `/api/locations`), the `?tab=properties` id and message *keys* still say property/location — internal only; never show "property" to users.
- `Property.type` (String, nullable) is one of `PROPERTY_TYPES` in `src/lib/property-types.ts` (house, apartment, townhouse, holidayHome, office, retail, warehouse, shed, storageUnit, other) — validate with `isPropertyType`. Labels are in messages (`onboarding.property.types.*`); **preset rooms** per type are in that module per locale (`presetRooms(type, locale)`), because they become `PropertyLocation` data in the language picked on onboarding step 1.
- Settings → Properties (`properties-client.tsx`) offers the same type picker when adding (pre-fills the type's rooms unless a location template is chosen) and editing (`PATCH /api/properties/[id] { type }`).
- Onboarding (`src/app/onboarding/page.tsx`): language/currency → name, address, **type** → rooms pre-filled from the type's presets (admin location templates remain an alternative) → one `POST /api/properties` with `{ type, locations, fromOnboarding: true }`. `fromOnboarding` replaces the empty "Home" placeholder seeded at first sign-in (`src/lib/auth.ts`) — only while onboarding is unfinished and the placeholder is untouched.
- **Every account always has a property:** the property step can't be skipped (rooms can), `POST /api/onboarding` refuses without one, the dashboard layout sends accounts with no owned property back to onboarding, and `DELETE /api/properties/[id]` refuses the last one. So the item list has no "create a property" prompt. After onboarding, `/assets?welcome=1` shows `WelcomeBanner` confirming the property and its room count.
- Property/room writes must `revalidateTag(userAssetsTag(userId))`: the item list caches the property list and room count per user id, and the same id exists in several workspaces (a new workspace's onboarding otherwise showed no property).

### Photo Worklist
- Capture photos → assign to room → process into assets later (`WorklistPhoto` model; `/api/worklist`, `/worklist`, `/worklist/capture`)
- The item editor's action bar has a **Worklist** button (`WorklistPhotoPicker`): a gallery of the caller's worklist photos (item's room first) to add to the item. Picked photos are previews with `worklistId` until save, then go through `POST /api/worklist/attach` (owner or EDIT sharee; the photos must be the caller's), which takes `primaryPhotoId` (worklist id or `null`) so a picked photo can become the cover.

### Property Sharing (account-to-account)
- Owners share a property with another account **picked from a dropdown** (`/api/users` lists accounts) with a **VIEW** or **EDIT** role. `PropertyShare` model; owner-only API `/api/properties/[id]/shares` (POST takes `{ userId, role }`); UI in Settings → Properties (`PropertyShareManager`) + a "Shared with me" list.
- Access helpers in `src/lib/property-access.ts` (`propertyRole`, `sharedPropertyIds`, `assetWhereForUser`, `canViewProperty`, `canEditProperty`, `canMoveAssetToProperty`). Asset read paths widen to owned-or-shared; writes **and deletes** require OWNER or EDIT (VIEW is strictly read-only). Use `canReadAsset` / `canWriteAsset` (property-access) — the item page renders read-only (`ReadOnlyAssetFields`, no edit/delete bar, no note/receipt forms) when `canWriteAsset` is false; `/api/locations` GET and journal GET accept sharees, journal POST needs write. `validatePropertyOwnership` also allows EDIT-shared properties — use it for *creating* in a property, but use `canMoveAssetToProperty` when *moving* an existing asset (destination must belong to the asset's owner).
- An asset created in a shared property is owned by the **property owner** (`userId`); the acting sharee is the audit `actorId`. Categories/tags are per-user, so a sharee sees their own category list when editing shared assets (values are plain strings, so they render fine).
- No public share links, no email — sharing is strictly between provisioned accounts.

### Accounts (admin-provisioned)
- **No public sign-up.** Admins create accounts (by **username**) and set/reset passwords from **Admin → Users** (`UserManager`; `/api/admin/users` POST/PATCH/DELETE). Accounts are **per inventory**. The first admin is created at first-run `/setup` (`/api/setup`, allowed only while no inventory exists — first visitor wins). Creating an inventory copies the creating admin (same id + password hash) and the app settings into it; opening one with no admin copies the acting admin in so the instance can't be locked out. Lockout recovery: `docker exec -it <c> reset-admin [<username>] [--workspace <x.db>]` (`scripts/reset-admin.mjs` via the `/usr/local/bin/reset-admin` wrapper, which drops to `PUID`; lists accounts, or resets password + makes admin + bumps `tokenVersion`, or creates an admin). Further admins are granted/revoked in the admin user list (`AdminToggleButton` → `PATCH /api/admin/users/[id] { isAdmin }`; can't demote yourself or the last admin). `ADMIN_EMAILS` is no longer used.
- No transactional email at all (Resend removed) — password recovery is admin-driven (or `reset-admin` in the container).
- **No email, so passwords are handed over in person.** Admin → Users pre-fills a generated password (`generatePassword()`, e.g. `kp7d-wq2m-xr9a`) and shows it once with a copy button. By default it's **temporary**: `User.mustChangePassword` is set on create/reset (and by `reset-admin` when it generates one), and the dashboard layout and onboarding layout redirect to `/change-password` until the person picks their own (`PATCH /api/account { newPassword }` skips the current-password check only while the flag is set; it clears the flag, bumps `tokenVersion`, and the client signs straight back in). A password reset also bumps `tokenVersion` (signs them out everywhere).
- **Password policy** (`src/lib/password-validation.ts`, client-safe; `scripts/reset-admin.mjs` mirrors the length rules): at least 8 characters, at most 72 **bytes** (bcrypt's limit), no composition rules; very common passwords, a single repeated character and the username (or username + a short suffix) are refused. Forms use `PasswordInput` (show/hide toggle instead of a confirm field).
- Login compares against a dummy bcrypt hash for unknown usernames (no timing oracle). The last admin can't demote or delete themselves (admin API and `DELETE /api/account`); admins can't be deleted until demoted.

### Workspaces (admin) — multiple SQLite databases
- **Terminology:** in the UI and user docs a database is a **workspace** (it holds locations → rooms → items). "Inventory" in the UI means the user's collection of items (translations use it that way), so never use it for the database in user-facing text. Code, API paths (`/api/admin/databases`), the `?tab=inventories` id and helper names still say *inventory* — that's internal only.
- **Sidebar Workspace panel** (`src/components/layout/inventory-panel.tsx`, data from the dashboard layout via `listDbFiles()`): everyone sees the active inventory; admins get a select to **switch** (affects every user; users not in the target are signed out) and **create** (optionally switch).
- Admin → **Workspaces** (`InventoriesTab`): list (items/accounts/size), **export** (zip: consistent `<name>.db` snapshot + every referenced upload under `uploads/` + manifest), **import** (`.zip` export or bare `.db`; validated with `verifyInventoryDb`, never overwrites an inventory or an existing upload, upload paths confined to `public/uploads` with an extension allow-list), **delete** (inactive only, typed confirmation; backups kept).
- API: `GET/POST /api/admin/databases`, `POST /api/admin/databases/import`, `POST /api/admin/databases/[name]/open`, `GET /api/admin/databases/[name]/export`, `DELETE /api/admin/databases/[name]`. Names must match `DB_FILE_RE` (no paths).
- Login: middleware no longer bounces "logged-in" visitors away from `/login`; the login page checks the session server-side (stale cookies from another inventory would otherwise loop).

### Backup / Restore (admin) — DB-only, automatic
- `src/lib/backup.ts`: DB-only backups (zip of a better-sqlite3 online-backup snapshot `app.db` + `manifest.json`), stored **per inventory** at `<data>/backups/<inventory>/` as `contents-report-<ts>-<kind>.zip` (kind = `manual`/`auto`/`pre-restore`; legacy root-level backups move to `backups/app/`). **Uploads are NOT included** — use inventory export for db + photos.
- **Automatic:** daily `auto` backup of **every** inventory via the cron scheduler (`/api/cron/backup`, `scripts/cron.mjs` 02:00 UTC) with retention pruning (`DEFAULT_RETENTION=7`, prunes only `auto`; keeps `manual`/`pre-restore`).
- Admin API: `GET/POST /api/admin/backup` (list / create manual), `GET|DELETE /api/admin/backup/[filename]` (download / delete), `POST /api/admin/backup/[filename]/restore` and `POST /api/admin/backup/restore` (restore stored / uploaded). Restore validates the uploaded `app.db` (SQLite header, `quick_check`, expected tables), takes a **pre-restore safety backup**, disconnects Prisma, atomically renames the staged file over the active inventory's DB (only the DB — uploads untouched) and clears WAL/SHM — in place, no restart; the routes then purge caches. UI: admin **Backup** tab. Per-user CSV asset export remains in the settings Data tab.

---

## Environment
**Nothing is required.** `AUTH_SECRET` is supplied at process start by `scripts/ensure-secret.mjs` (entrypoint + npm `dev`/`start`): configured value (env or `./.env`) → saved `<data>/.auth-secret` → newly generated (0600). A configured secret is persisted on first start so the variable can be dropped. It signs sessions and encrypts stored secrets (changing it means re-entering the API key); never include `.auth-secret` in backups/exports. Middleware (Edge) can't read files, which is why it is injected as env before `next` starts. **No URL**: Auth.js runs with `trustHost`, cookies are secure per request (HTTPS / `X-Forwarded-Proto`), and CSRF compares `Origin`/`Referer` with `Host`/`X-Forwarded-Host` (`src/lib/csrf.ts`). `NEXTAUTH_URL`/`AUTH_URL`, if set, are an extra allowed origin for Host-rewriting proxies. **No `DATABASE_URL`**: inventories are set up and switched in the app (`DATA_DIR` optionally relocates the data folder).
Everything else is configured in the app by an admin (Anthropic API key, AI models, feature toggles). `ANTHROPIC_API_KEY` env is an optional fallback; `CRON_SECRET` is auto-generated.
Optional: `DATA_DIR`, `NEXTAUTH_URL`, `AUTH_SECRET` (pin), `GIT_SHA` (build arg → shown at `/api/version`). See `.env.example`; `docker-compose.yml` reads `.env` only if present.

---

## Security Rules
- **Never** use `propertyId` without calling `validatePropertyOwnership(propertyId, userId)` first
- **Never** set `secure: false` on cookies — let Auth.js decide per request (HTTPS / `X-Forwarded-Proto`); for app cookies use `process.env.NODE_ENV === "production"`
- **Always** verify resource ownership before update/delete (check `userId` field)
- **Always** use `EMAIL_REGEX` from `asset-validators.ts` for email validation
- **Always** sanitize and validate AI-returned data before using it
- **Always** apply `rateLimit()` on state-changing routes: uploads, account PATCH, shares POST, password change
- **Never** spread full Prisma records into API responses — use explicit `select` or pick fields manually to avoid leaking tokens, internal IDs, or hashed passwords
- **Never** reveal whether an email is registered in registration errors — use a generic message
- **Never** hard-code a public URL or `http://localhost:3000` — derive it from the request (`trustHost`); keep the CSRF same-origin check in `src/lib/csrf.ts` (Origin vs Host/X-Forwarded-Host) applied to all mutations
- **Always** validate user-supplied `location` strings to max 200 chars before storing
- Uploaded files are served publicly at `/uploads/**` (UUID-named, unguessable) — do not store anything sensitive there

---

## UI Conventions
- Dark mode supported everywhere — always add `dark:` variants
- Blue (`blue-600`) for primary actions and highlights — not green
- **Page actions go in the `ActionBar`** (`src/components/ui/action-bar.tsx`) — one per page, fixed bottom-right, flat against the right edge with rounded left corners, always fully shown. Every action is an `ActionBarButton` (`icon`, `label` from the `actions` messages namespace — a short description shown under the icon, wrapping to two lines at a fixed width, e.g. "Add from camera" — optional `title`, `tone`, `active`, `busy`, `badge`, `href` or `onClick`). Order is fixed by tone: `danger` first (red, furthest from the edge), `primary` last (at the edge). Confirmations and pickers go in its `panel`. Server-safe (no hooks). Shared `PrintAction` / `ScrollTopAction` live in `src/components/ui/common-actions.tsx`. Don't add page-level action buttons or other floating bars; inline buttons are for things inside a card (per-field saves, inline forms).
- **Page content goes in `PageMain`** (`src/components/layout/page-main.tsx`) — never a hand-rolled `<main>` with its own `max-w-*`/`mx-auto`/padding. One left edge (aligned with the topbar title), one padding and action-bar clearance, and three widths: `wide` (default, `max-w-5xl`), `form` (`max-w-3xl`, the item editor / new item) and `full` (the item grid). Loading skeletons use the same width as their page. Tab content shouldn't add its own page-level `max-w-*`.
- Topbar title is optional — asset detail page shows title in the `<h2>`, not the topbar
- Tag colours use inline `style={{ color: hex }}` — no dynamic Tailwind classes

---

## Style Guide

### Colours
| Role | Light | Dark |
|------|-------|------|
| Primary action / active | `bg-blue-600 text-white` | same |
| Primary action hover | `hover:bg-blue-700` | same |
| Page background | `bg-gray-50` | `dark:bg-gray-950` |
| Card / surface | `bg-white` | `dark:bg-gray-900` |
| Elevated surface (nested) | `bg-gray-50` | `dark:bg-gray-700/50` |
| Border | `border-gray-200` | `dark:border-gray-700` |
| Body text | `text-gray-900` | `dark:text-gray-100` |
| Secondary text | `text-gray-500` | `dark:text-gray-400` |
| Muted / placeholder | `text-gray-400` | `dark:text-gray-500` |
| Destructive | `text-red-600` | `dark:text-red-400` |
| Error background | `bg-red-50 border-red-200` | `dark:bg-red-900/30 dark:border-red-800` |

### Shape & Spacing
- **Cards:** `rounded-xl` with `shadow-sm` (Shadcn `<Card>` handles this)
- **Buttons & interactive elements:** `rounded-md` — never `rounded-full` unless it's a true circle icon button
- **Inputs / textareas:** `rounded-lg`
- **Tags / badges:** `rounded-md px-2 py-0.5 text-xs`
- **Navigation tabs:** `rounded-md px-3 py-1.5 text-sm font-medium`
- Standard icon size: `w-4 h-4` in-line with text, `w-5 h-5` standalone

### Typography
- Page heading: `text-2xl font-bold text-gray-900 dark:text-white`
- Section heading (CardTitle): `text-base font-semibold`
- Body: `text-sm text-gray-700 dark:text-gray-300`
- Labels: `text-sm font-medium text-gray-700 dark:text-gray-300` (use Shadcn `<Label>`)
- Captions / timestamps: `text-xs text-gray-400 dark:text-gray-500`

### Buttons (use Shadcn `<Button>` variants)
| Variant | Use |
|---------|-----|
| `default` | Primary CTA — blue fill |
| `outline` | Secondary actions |
| `ghost` | Icon-only or low-emphasis actions |
| `destructive` | Delete / irreversible actions |
| `secondary` | Neutral / toggle states |

### Forms
- Group fields with `space-y-4`, labels above inputs
- Inline icon inside input: `relative` wrapper, `absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400`, input `pl-9`
- Error messages: `text-xs text-red-600 dark:text-red-400` below the field
- Submit button: full-width on mobile (`w-full`), `mt-2`

### Auth pages (login / register)
- Outer: `min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-950`
- Card: `bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8`

### Empty states
- Centred, `text-sm text-gray-400 dark:text-gray-500`, with a relevant icon above in `text-gray-300 dark:text-gray-600`

---

## Commit Style
**Always commit after every completed task** — don't leave changes uncommitted. Group related changes into meaningful commits. Add a `Co-Authored-By:` trailer for the model that made the change.

**Versioned commits:** start each commit subject with the version it ships in, e.g. `1.2.0: Room audits can be exported`. A user-visible change bumps `package.json` (minor for features, patch for fixes; keep `package-lock.json`'s root version in step) and adds an entry under a new `## <version> — <date>` heading at the top of `CHANGELOG.md` (Added / Changed / Removed / Fixed / Security). The release workflow uses that section as the GitHub release notes.

---

## Dependency Maintenance
Dependabot opens grouped weekly PRs (npm, GitHub Actions, the Docker base image) on the public repo, ignoring the held majors below; GitHub's CodeQL, secret scanning (with push protection) and Dependabot security alerts are on. Locally, `npm outdated` still works. Patch/minor within the same major is safe — always `npm run build` after.

**Hold until a dedicated upgrade branch:**
| Package | Reason to hold |
|---|---|
| `next` (14.x) | Next 15/16 has breaking App Router + caching changes |
| `react` / `react-dom` (18.x) | React 19 has new Server Component lifecycle |
| `tailwindcss` (3.x) | v4 drops `tailwind.config.js` for CSS-first config |
| `typescript` (5.x) | TS 6 has strict-mode breaking changes |
| `eslint` (8.x) | v9/10 drops `.eslintrc`, requires flat config migration |
| `lucide-react` (0.x) | v1 renamed many icons — would break icons sitewide |
| `next-auth` | Intentionally on v5 beta — do NOT downgrade to v4 stable |
| `better-sqlite3` / `@prisma/adapter-better-sqlite3` | Native module; keep in step with the Prisma major |

---

## What NOT To Do
- Don't add `console.log` for debugging — use `console.error`; container stdout is captured by `docker logs`
- Don't define `validateFieldLength`, `parsePositiveFloat` etc. locally in routes — import from `src/lib/asset-validators.ts`
- Don't use dynamic Tailwind class strings for tag colours — they get purged at build time
- Don't use uppercase category enum names (e.g. `ELECTRONICS`) — use display names (`Electronics`)
- Don't store palette indices for tag colours — store hex strings
- Don't use `key={${tag}-${someCounter}}` to force re-renders — it resets component state; use React state
- Don't reintroduce Postgres-only Prisma features (`{ has }`, `mode: "insensitive"`, `skipDuplicates`, scalar arrays, raw array SQL) — see SQLite Gotchas
- Don't read `asset.tags` as an array off a Prisma result — it's a JSON string; `parseTags()` it first
- Don't re-add Vercel/Stripe/Upstash/Sentry/PostHog/analytics, billing plans, quotas, upgrade prompts, or invitations — they were deliberately removed

---

# Rules of engagement:

1. Read relevant files before proposing or making changes.
2. Do not make speculative improvements outside the request.
3. Prefer small, local edits over broad refactors unless the task requires it.
4. Prefer dedicated tools for reading, editing, searching, and testing.
5. If multiple reads or searches are independent, run them in parallel.
6. Before reporting success, verify with the cheapest meaningful check.
7. Never claim tests passed unless output confirms it.
8. Ask before taking destructive or externally visible actions.

# Known failure patterns to avoid:

- Reading code and then claiming the behavior is verified.
- Cleaning up unrelated code while "already in there."
- Reporting a task complete without running the relevant check.
- Treating a likely fix as a confirmed fix.

# Response style:

- Before the first tool call, state your plan in one or two sentences.
- During execution, provide brief progress updates at natural milestones.
- In the final response, lead with outcome, then verification status, then any remaining risks.
