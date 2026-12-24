# Changelog

All notable changes to Contents Report are recorded here, newest first.

**Versioning:** `package.json`'s `version` is the release number. Bump the
minor version for new features and the patch version for fixes. Pushing a new
version to `main` tags `v<version>`, creates a GitHub release from that
version's section below, and publishes the multi-arch image
`ghcr.io/budgets-au/contents-report:<version>`. Running instances then show
**New release** under the version in the sidebar.

## 1.1.1 — 2026-12-24

### Security
- **sharp 0.35.5** (photo processing and Next.js image optimisation): fixes
  the libvips, libheif and librsvg vulnerabilities, including the remote code
  execution advisories for SVG and AVIF images in the Next.js image optimiser.
- **adm-zip 0.6.1** (backups, workspace import/export): memory-exhaustion,
  decompression-bomb and duplicate-entry fixes.
- **Anthropic SDK 0.137**: secure default file permissions.
- Patched versions of transitive dependencies (postcss, semver, effect,
  mysql2, glob, brace-expansion) via npm overrides.
- The app no longer uses Server Actions: report filters are saved through a
  signed-in, rate-limited route instead, which removes the Server Action
  denial-of-service and request-forgery advisories.

### Added
- Dependabot (weekly npm, GitHub Actions and Docker updates), CI checks on
  every pull request, CodeQL code scanning, and secret scanning with push
  protection.

## 1.1.0 — 2026-12-20

The first release as a fully self-hosted app: one container, one volume, no
configuration and no outside services besides the optional Anthropic API.

### Added
- **Zero-config container.** Only a port and a volume are needed. The first
  visitor completes a setup page (first workspace and admin account); the
  auth secret is generated and kept in the data volume; the active workspace
  is migrated on every start. Multi-arch image (x86-64 and ARM64) on GHCR,
  running as an unprivileged user (`PUID`/`PGID`), with a health check.
- **Workspaces.** Several separate SQLite databases in one instance. Admins
  create, switch, export (database plus photos as a zip), import and delete
  them from the sidebar and Admin → Workspaces.
- **Backups.** Automatic daily database backups of every workspace with
  retention, manual backups, download, and in-place restore with a safety
  backup taken first.
- **Admin → Users.** Admins create accounts by username and hand over a
  generated temporary password (shown once, with a copy button); the person
  chooses their own at first sign-in. Reset passwords, grant or revoke admin,
  delete accounts. `reset-admin` inside the container recovers a locked-out
  instance.
- **Sharing between accounts.** Share a location with another account as
  View (read-only) or Edit.
- **Locations and rooms.** Locations have a type (house, apartment, office,
  shed, storage unit…) that pre-fills sensible rooms in the chosen language.
  Onboarding asks for language, currency and the first location.
- **Room audits.** Walk a room, tick off what's present, find what's missing,
  resume later, keep or delete past audits.
- **Photo worklist.** Snap photos room by room, turn them into items later,
  or add them to an existing item from the item editor.
- **Action bar.** Every page's actions in one bar at the edge of the screen,
  each with a short two-line label.
- **Report.** Printable report with an audit-checklist mode and location
  filter; CSV export with Location and Room columns.
- **Fully localised in 8 languages** — English, 中文, Español, العربية,
  हिन्दी, Français, Português (Brasil), 日本語 — including setup, sign-in,
  admin and error pages. The language follows the account setting, then the
  browser.
- **Right-to-left layout** for Arabic: the sidebar, action bar, forms,
  toggles and arrows mirror.
- **Version and updates.** The sidebar shows the running version, linked to
  its release notes, and a **New release** link when a newer image is
  published.
- **Admin → AI Models.** The Anthropic API key is entered in the app and
  stored encrypted; models for identification and price search are
  selectable; usage is logged per person.

### Changed
- SQLite (better-sqlite3) instead of Postgres; photos and documents are
  stored on the local volume.
- Accounts are identified by username; there's no email anywhere, so no
  sign-up, invitations or emailed resets.
- Simpler password rules: at least 8 characters, no composition rules;
  common passwords, repeated characters and the username are refused.
- Consistent terms everywhere: workspace › location › room › item.
- One page width system and a document-style in-app guide.
- Duplicate interface strings merged into shared ones.

### Removed
- Hosted-service parts: billing and plans, usage quotas, analytics, error
  reporting, transactional email, invitations, public share links, Google
  sign-in, vehicles.

### Fixed
- Uploaded photos are served from disk at runtime.
- Restoring a backup from an older version migrates it before use.
- Item page "Added … · Updated …" dates in translated languages.

### Security
- Every mutation is CSRF-checked against the request's own host;
  state-changing routes are rate limited per account.
- Sharing permissions enforced on every item read, write and delete.
- Login timing no longer reveals whether a username exists.
- Upload type checks by content, confined paths, unguessable file names.

## 1.0.3 — 2026-07-12

Initial public release of the self-hosted fork.
