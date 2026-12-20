# Contents Report

A self-hosted web app for cataloguing everything you own — electronics, furniture, jewellery, collectibles — so you're ready for an insurance claim. AI-assisted item identification, room audits, printable reports and multilingual support, all in a single Docker container. Keep several separate workspaces, each its own SQLite database.

[![Docker image](https://github.com/budgets-au/contents-report/actions/workflows/docker.yml/badge.svg)](https://github.com/budgets-au/contents-report/pkgs/container/contents-report)
[![Release](https://img.shields.io/github/v/release/budgets-au/contents-report)](https://github.com/budgets-au/contents-report/releases)
[![Licence: PolyForm Noncommercial](https://img.shields.io/badge/licence-PolyForm%20Noncommercial-blue)](LICENSE)

| Items | Item | Report |
|---|---|---|
| <img src="screenshots/items-light.png" width="280" /> | <img src="screenshots/item-light.png" width="280" /> | <img src="screenshots/report-light.png" width="280" /> |
| <img src="screenshots/items-dark.png" width="280" /> | <img src="screenshots/item-dark.png" width="280" /> | <img src="screenshots/report-dark.png" width="280" /> |

| Photo worklist | Room audit | Locations & rooms |
|---|---|---|
| <img src="screenshots/worklist-light.png" width="280" /> | <img src="screenshots/audit-light.png" width="280" /> | <img src="screenshots/locations-light.png" width="280" /> |
| <img src="screenshots/worklist-dark.png" width="280" /> | <img src="screenshots/audit-dark.png" width="280" /> | <img src="screenshots/locations-dark.png" width="280" /> |

| 8 languages, right-to-left for Arabic | | On a phone | |
|---|---|---|---|
| <img src="screenshots/items-ar-rtl.png" width="280" /> | <img src="screenshots/item-ja.png" width="280" /> | <img src="screenshots/mobile-items.png" width="130" /> | <img src="screenshots/mobile-item.png" width="130" /> |

---

## Features

### Items
- **Rich metadata** — Purchase price & date, brand, model, serial number, condition, warranty expiry, location and room, category, tags, notes, receipts and documents
- **Photos** — Multiple photos per item, uploaded in the background as soon as they're selected, with automatic resizing and thumbnails
- **QR codes** — Printable QR label for any item
- **Item navigation** — Swipe or arrow keys to move between items while keeping filters

### AI (Anthropic Claude)
- **Identify with AI** — Claude analyses your photos and pre-fills name, brand, model, category and estimated retail value
- **AI price research** — Searches the web for current retail pricing and records the sources
- **Price lock** — Manually entered prices are never overwritten by AI
- **Admin controls** — Choose models, toggle features and set the API key in Admin → AI Models. No usage limits; usage is logged for the admin

### Organisation
- **Locations & rooms** — Separate locations (home, apartment, holiday house, shed or garage, storage unit, office, shop, warehouse…), each with its own rooms; picking a type pre-fills its usual rooms
- **Categories & tags** — Built-in and custom categories; colour-coded, filterable tags
- **Search, filter & bulk edit** — Combine filters, sort, and multi-select to recategorise, tag, move or delete

### Worklist & audits
- **Photo worklist** — Photograph items room by room now, turn them into items later
- **Gap detection** — "Missing cost" and "Missing receipts" views highlight incomplete items
- **Room audits** — Walk a room with a checklist of what should be there; resume later and keep a history

### Reports & data
- **Insurance report** — Printable register grouped by room or category with subtotals, plus an audit-checklist mode
- **Export** — CSV (respects filters) or ZIP (CSV + images)
- **Workspaces** — Several separate workspaces (e.g. home, business, a parent's house), each its own SQLite database with its own accounts. Switch or create them from the Workspace panel at the top of the sidebar; export (database + photos as one zip), import and delete them in Admin → Workspaces
- **Backups** — Automatic daily backups of every workspace with retention, plus manual backup, download and restore (Admin → Backup)

### Accounts & sharing
- **Admin-provisioned accounts, no email needed** — No public sign-up; on Admin → Users an admin adds a person with a generated temporary password to hand over, and they choose their own at first sign-in. Forgotten passwords are reset the same way. Passwords need 8+ characters — no symbol/uppercase rules, but common passwords are refused
- **Location sharing** — Share a location with another account as **view** or **edit**

### Internationalisation
- **8 languages** — English, Arabic (RTL), Spanish, French, Hindi, Japanese, Brazilian Portuguese, Simplified Chinese
- **Currency** — Chosen per user; prices and totals format to their locale

---

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router, TypeScript) |
| Styling | Tailwind CSS, Radix UI, shadcn/ui |
| Auth | NextAuth.js v5 (username/password, JWT sessions) |
| Database | **SQLite** via Prisma 7 + `better-sqlite3` |
| File storage | Local disk (`public/uploads`, a Docker volume) |
| AI | Anthropic Claude API (vision + web search) |
| Scheduling | `node-cron` inside the container (backups, cleanup) |
| i18n | next-intl |

No external services are required apart from the (optional) Anthropic API.

---

## Running with Docker

All you need is a port and one volume — no configuration. Images are published for x86-64 and ARM64 (Apple Silicon Macs, Raspberry Pi 4/5, most NAS units; Docker picks the right one) by the `Docker image` GitHub workflow to `ghcr.io/budgets-au/contents-report` (`:latest` follows `main`; releases are tagged `:1.2.3` and `:1.2`):

```bash
docker run -d --name contents-report --restart unless-stopped \
  -p 3000:3000 -v contents-data:/app/data ghcr.io/budgets-au/contents-report:latest
```

or build it yourself: `docker build -t contents-report .` (then use `contents-report` as the image), or `docker compose up -d --build`.

Open `http://localhost:3000`. With no database yet you'll get a **setup page**: name your first workspace and create the admin account. (Whoever completes setup first becomes admin, so do it before exposing the port.) A short onboarding follows — language and currency, then your first location: its name, type and rooms (pre-filled for the type). Every account goes through it on first sign-in, in each workspace; a location is required, and the last one can't be deleted. Then add your Anthropic API key in **Admin → AI Models**.

On every start the container prepares the auth secret, migrates the active workspace (if any), starts the scheduler, and starts the app. Everything persistent is in the one volume at `/app/data`:

| Path in `/app/data` | Contents |
|---|---|
| `*.db`, `config.json` | Workspace databases (each holds its own locations, items and accounts) and which one is active |
| `uploads/` | Photos, receipts and documents |
| `backups/<workspace>/` | Automatic and manual database backups |
| `.auth-secret` | Generated secret that signs sessions and encrypts the stored API key |

> Back up the whole volume (and keep copies off the host). In-app backups cover databases only; **Export** in Admin → Workspaces downloads an workspace's database and photos together. Keep `.auth-secret` with your volume backups — without it, saved API keys must be re-entered and everyone signs in again.

### Reverse proxy / HTTPS

No URL needs configuring: the app uses the request's `Host` (or `X-Forwarded-Host`) and `X-Forwarded-Proto`, and switches to secure cookies automatically over HTTPS. Most proxies (Caddy, Traefik) forward these by default. With nginx, add `proxy_set_header Host $host;` and `proxy_set_header X-Forwarded-Proto $scheme;` — or set `NEXTAUTH_URL=https://your.host` if the proxy must rewrite `Host`.

### Permissions (NAS / bind mounts)

The app runs as an unprivileged user — uid/gid `1000` by default — and takes ownership of `/app/data` on start. To match the owner of a host folder (e.g. a Synology or Unraid share), set `PUID` / `PGID`:

```bash
docker run -d -p 3000:3000 -e PUID=1026 -e PGID=100 \
  -v /volume1/docker/contents:/app/data ghcr.io/<owner>/<repo>:latest
```

Running with `--user <uid>:<gid>` also works, provided the folder is already writable by that user.

### Health and shutdown

The image has a built-in healthcheck (`/api/version`), so `docker ps`, Portainer and NAS dashboards show *healthy* / *unhealthy*. `docker stop` shuts the app down cleanly.

### Locked out?

Reset (or create) an admin account from the host:

```bash
docker exec -it contents-report reset-admin            # list accounts in the active workspace
docker exec -it contents-report reset-admin <username> # temporary password (choose your own at sign-in), made admin, signed out everywhere
```

Add `--password '<new>'` to choose the password, or `--workspace office.db` for an inactive workspace. Outside Docker: `npm run reset-admin -- <username>`.

### Optional settings

None are required. See `.env.example` (Compose reads `.env` if present): `LOG_LEVEL` (`error` default, `info` adds refused/not-found requests, `debug` logs every request — see them with `docker logs`), `PUID` / `PGID` (see above), `ANTHROPIC_API_KEY` (fallback if no key is saved in the app), `NEXTAUTH_URL` (see above), `AUTH_SECRET` (to pin a value instead of the generated one), `DATA_DIR`, `CRON_SECRET`.

### Upgrading from an older version

Older versions used two volumes (`db-data` and `uploads`) and required `AUTH_SECRET` / `NEXTAUTH_URL`.

- **Secret:** keep your `.env` for the first start — the existing `AUTH_SECRET` is saved into the volume automatically. After that `.env` can go.
- **Uploads:** either keep mounting the old volume (uncomment the `uploads` lines in `docker-compose.yml`), or copy it into the data volume once and drop it:

  ```bash
  docker compose down
  docker run --rm -v contents-report_uploads:/from -v contents-report_db-data:/to alpine \
    sh -c 'mkdir -p /to/uploads && cp -a /from/. /to/uploads/'
  docker compose up -d --build
  ```

### Building a multi-arch image yourself

```bash
docker buildx build --platform linux/amd64,linux/arm64 \
  --build-arg GIT_SHA=$(git rev-parse --short HEAD) \
  -t contents-report:latest .
```

---

## Local development

Requires Node.js 20.

```bash
npm install
npm run dev                     # no .env needed; open /setup to create your first workspace
```

Verify changes with `npm run build`. For schema changes: `DATABASE_URL=file:./data/<workspace>.db npx prisma migrate dev --name <change>`; the app migrates each workspace when it's opened, and the container migrates the active one on start.

---

## Scheduled jobs

Run inside the container by `scripts/cron.mjs` (UTC):

| Route | Schedule | Purpose |
|---|---|---|
| `/api/cron/backup` | 02:00 daily | Automatic backup of every workspace + retention pruning (keeps 7 each) |
| `/api/cron/cleanup-staged` | 03:00 daily | Delete orphaned staged uploads older than 24h |

Both require `Authorization: Bearer $CRON_SECRET`.

---

## Project structure

```
src/
├── app/
│   ├── (auth)/              # Login
│   ├── setup/               # First-run setup (no database yet)
│   ├── (dashboard)/         # Assets, audits, report, worklist, guide, settings, admin
│   ├── api/                 # Route handlers (assets, audits, properties, admin, cron, AI…)
│   ├── onboarding/          # First-run wizard
│   └── uploads/[...path]/   # Serves uploaded files from disk
├── components/              # UI (assets, admin, settings, layout, report)
├── lib/                     # Auth, Prisma, access control, uploads, backups, AI, rate limiting
└── i18n/                    # next-intl config
messages/                    # Translations
prisma/                      # Schema and migrations (SQLite)
scripts/                     # cron.mjs, migrate-active.mjs, ensure-secret.mjs, reset-admin.mjs
```

## Updates

The sidebar shows the running version, linked to its release notes. When a newer release is published, a **New release** link appears under it: the server checks the image's tags on GHCR (anonymously, at most once an hour). To update, pull the new image and recreate the container; the workspace is migrated on start.

## Support

Contents Report is free and developed in spare time. If it's useful to you, you can [buy me a coffee](https://buymeacoffee.com/budgets) (also linked at the bottom of the sidebar).

## Licence

[PolyForm Noncommercial 1.0.0](LICENSE): free for personal and household use. Charities, education, public research, hobby and amateur projects are all fine. **Commercial use is not granted**: don't run it as part of a paid service or bundle it into a product you sell. If you want a commercial licence, open a discussion on GitHub.
