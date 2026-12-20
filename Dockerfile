# syntax=docker/dockerfile:1
# Multi-arch (linux/amd64 + linux/arm64). Native modules (better-sqlite3, sharp)
# are compiled inside the image for the target platform — do NOT copy host
# node_modules and do NOT hardcode --platform here; let buildx pick the target.

FROM node:20-bookworm-slim AS base
WORKDIR /app
# Toolchain for compiling native addons (better-sqlite3, sharp)
RUN apt-get update && apt-get install -y --no-install-recommends \
      python3 make g++ ca-certificates \
    && rm -rf /var/lib/apt/lists/*
ENV NEXT_TELEMETRY_DISABLED=1

# ---- deps: install all dependencies (incl. Prisma CLI for runtime migrations) ----
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# ---- builder: generate Prisma client + build Next, then trim for runtime ----
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# NEXT_PUBLIC_* / build args are inlined at build time.
# Build marker (git short SHA). next.config.mjs folds it into
# NEXT_PUBLIC_APP_VERSION (e.g. "1.0.3+1292b62"); surfaced at /api/version
# and in Settings → About.
ARG GIT_SHA=""
ENV GIT_SHA=$GIT_SHA
RUN npm run build \
    # Runtime needs prod deps only (the Prisma CLI is a prod dep: the app runs
    # migrations itself). Drop the build cache, the Next SWC compiler binaries
    # (`next start` doesn't use them) and musl (Alpine) native builds — this
    # image is Debian/glibc.
    && npm prune --omit=dev \
    && rm -rf .next/cache node_modules/@next/swc-* node_modules/.cache \
       node_modules/@swc/core-linux-*-musl node_modules/@img/*linuxmusl*

# ---- runner: no compiler toolchain; runs as an unprivileged user ----
FROM node:20-bookworm-slim AS runner
WORKDIR /app
# tini: PID 1 that forwards `docker stop` to the app and scheduler and reaps
# child processes (migrations). setpriv (util-linux) drops root in the entrypoint.
RUN apt-get update && apt-get install -y --no-install-recommends tini ca-certificates \
    && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    CHECKPOINT_DISABLE=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    PUID=1000 \
    PGID=1000
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.mjs ./next.config.mjs
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY docker-entrypoint.sh ./docker-entrypoint.sh
COPY scripts/reset-admin.sh /usr/local/bin/reset-admin
RUN chmod +x docker-entrypoint.sh /usr/local/bin/reset-admin \
    && mkdir -p /app/data && chown node:node /app/data

# Everything persistent (inventory databases, uploads, backups, generated
# secret) lives here — mount one volume.
VOLUME ["/app/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/version').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
STOPSIGNAL SIGTERM
ENTRYPOINT ["/usr/bin/tini", "-g", "--", "./docker-entrypoint.sh"]
