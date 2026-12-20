#!/bin/sh
# `docker exec -it <container> reset-admin [<username>]` — see scripts/reset-admin.mjs.
# Runs as the app user so any SQLite files it creates stay writable by the app.
cd /app || exit 1
if [ "$(id -u)" = "0" ]; then
  exec setpriv --reuid="${PUID:-1000}" --regid="${PGID:-1000}" --clear-groups \
    env HOME=/tmp node scripts/reset-admin.mjs "$@"
fi
exec node scripts/reset-admin.mjs "$@"
