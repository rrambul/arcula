# ── Stage 1: Install dependencies ───────────────────────
FROM node:24-alpine AS deps
# No Prisma CLI update check (checkpoint.prisma.io) from any pnpm or prisma step.
ENV CHECKPOINT_DISABLE=1
RUN corepack enable && corepack prepare pnpm@10.12.3 --activate
WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json ./apps/api/
COPY packages/database/package.json ./packages/database/
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/shared-utils/package.json ./packages/shared-utils/
COPY packages/shared-validators/package.json ./packages/shared-validators/

RUN pnpm install --frozen-lockfile

# ── Stage 2: Generate Prisma client & build ─────────────
FROM node:24-alpine AS builder
# No Prisma CLI update check (checkpoint.prisma.io) from any pnpm or prisma step.
ENV CHECKPOINT_DISABLE=1
RUN corepack enable && corepack prepare pnpm@10.12.3 --activate
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=deps /app/packages/database/node_modules ./packages/database/node_modules
COPY --from=deps /app/packages/shared-types/node_modules ./packages/shared-types/node_modules
COPY --from=deps /app/packages/shared-utils/node_modules ./packages/shared-utils/node_modules
COPY --from=deps /app/packages/shared-validators/node_modules ./packages/shared-validators/node_modules

COPY . .

RUN pnpm --filter @arcula/database exec prisma generate
RUN pnpm run build --filter=@arcula/api...

# Create a standalone deployment with pnpm deploy
RUN pnpm --filter @arcula/api deploy /deploy --prod --legacy

# Copy generated Prisma client to a stable location (pnpm stores it deep inside .pnpm virtual store)
RUN mkdir -p /generated-prisma && \
    cp -r "$(find /app/node_modules/.pnpm -path '*/.prisma/client' -type d | head -1)" /generated-prisma/client

# ── Stage 3: Production runner ──────────────────────────
FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
# The Prisma CLI runs "migrate deploy" at every start (entrypoint.sh) and would
# otherwise send a version check to checkpoint.prisma.io. Nothing may leave the
# server unless the admin turns it on (scripts/check-no-telemetry.mjs checks this).
ENV CHECKPOINT_DISABLE=1

# Create non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 appuser

# Copy the standalone deployment (includes @prisma/client runtime)
COPY --from=builder /deploy/node_modules ./node_modules
COPY --from=builder /app/apps/api/dist ./dist

# Copy generated Prisma client from the builder stage (avoids running prisma generate in runner)
# pnpm stores it inside the virtual store; copy to the standard location for Node resolution
COPY --from=builder /generated-prisma/client ./node_modules/.prisma/client

# Copy Prisma schema for migrations at startup
COPY --from=builder /app/packages/database/prisma ./prisma

# Install Prisma CLI (only needed for migrations at startup)
RUN mkdir -p /prisma-cli && cd /prisma-cli && npm init -y && npm install prisma@6.19.3

# Copy entrypoint script
COPY apps/api/entrypoint.sh ./entrypoint.sh
RUN chmod +x ./entrypoint.sh

# The backup folder (BACKUP_DIR in compose.yml); a volume is mounted over it.
RUN mkdir -p /backups && chown appuser:nodejs /backups

# Switch to non-root user
USER appuser

EXPOSE 3001

CMD ["./entrypoint.sh"]
