#!/bin/sh
set -e

# Zero configuration: everything lives in /app/data (one volume).
#
# Started as root (the default), this prepares the volume, hands it to
# PUID:PGID (default 1000:1000, the image's "node" user) and re-runs itself as
# that user — the app never runs as root. Started with `--user`, it skips
# straight to the unprivileged part.

PUID="${PUID:-1000}"
PGID="${PGID:-1000}"

if [ "$(id -u)" = "0" ]; then
  # Uploads live in the data volume (data/uploads). public/uploads is a symlink
  # to it — unless an older setup still mounts a separate volume at
  # /app/public/uploads, which then keeps being used as-is.
  mkdir -p /app/data/uploads
  if [ ! -e /app/public/uploads ]; then
    ln -s /app/data/uploads /app/public/uploads
  fi

  # Give the app user ownership of everything it writes. Only entries with the
  # wrong owner are touched, so this is quick on every start after the first
  # (and fixes volumes created by older, root-running versions).
  for dir in /app/data /app/public/uploads /app/.next; do
    find -H "$dir" \( ! -user "$PUID" -o ! -group "$PGID" \) -exec chown -h "$PUID:$PGID" {} + 2>/dev/null || true
  done

  exec setpriv --reuid="$PUID" --regid="$PGID" --clear-groups env HOME=/tmp "$0" "$@"
fi

# ---- unprivileged from here ----
if [ ! -w /app/data ]; then
  echo "[entrypoint] /app/data is not writable by uid $(id -u). Fix the volume's ownership or set PUID/PGID." >&2
  exit 1
fi

# AUTH_SECRET: use the configured one, else the one saved in the data folder,
# else generate and save one (scripts/ensure-secret.mjs).
AUTH_SECRET="$(node scripts/ensure-secret.mjs)"
export AUTH_SECRET

# Migrate the active inventory, if any. No database is required to start:
# with none, the app shows first-run setup in the browser.
node scripts/migrate-active.mjs

# The scheduler authenticates to the app's cron endpoints with a shared secret.
# Nothing outside the container needs it, so generate one per start unless the
# operator pinned one. Both processes below inherit it.
if [ -z "${CRON_SECRET}" ]; then
  CRON_SECRET="$(node -e 'process.stdout.write(require("crypto").randomBytes(32).toString("hex"))')"
  export CRON_SECRET
fi

echo "[entrypoint] starting cron scheduler..."
node scripts/cron.mjs &

echo "[entrypoint] starting Next.js server on ${PORT:-3000} as uid $(id -u)..."
# scripts/server.mjs = next + request logging (LOG_LEVEL). tini (PID 1, -g)
# sends `docker stop`'s SIGTERM to this whole process group, so both the server
# and the scheduler shut down cleanly.
exec node scripts/server.mjs
