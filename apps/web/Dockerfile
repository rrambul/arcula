# ── Stage 1: Install dependencies ───────────────────────
FROM node:24-alpine AS deps
# No Prisma CLI update check (checkpoint.prisma.io) from any pnpm or prisma step.
ENV CHECKPOINT_DISABLE=1
RUN corepack enable && corepack prepare pnpm@10.12.3 --activate
WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/web/package.json ./apps/web/
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/shared-utils/package.json ./packages/shared-utils/
COPY packages/shared-validators/package.json ./packages/shared-validators/

RUN pnpm install --frozen-lockfile

# ── Stage 2: Build ──────────────────────────────────────
FROM node:24-alpine AS builder
# No Prisma CLI update check (checkpoint.prisma.io) from any pnpm or prisma step.
ENV CHECKPOINT_DISABLE=1
RUN corepack enable && corepack prepare pnpm@10.12.3 --activate
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/web/node_modules ./apps/web/node_modules
COPY --from=deps /app/packages/shared-types/node_modules ./packages/shared-types/node_modules
COPY --from=deps /app/packages/shared-utils/node_modules ./packages/shared-utils/node_modules
COPY --from=deps /app/packages/shared-validators/node_modules ./packages/shared-validators/node_modules

COPY . .

# No Next.js telemetry from a self-built image (scripts/check-no-telemetry.mjs).
ENV NEXT_TELEMETRY_DISABLED=1

# Build-time settings (override with --build-arg).
# API_INTERNAL_URL: where the Next server reaches the API. Next writes the
# /api/* rewrite into the build, so the default is the compose service name.
# NEXT_PUBLIC_SENTRY_DSN: Next inlines it into the client bundle; empty = off.
ARG API_INTERNAL_URL=http://api:3001
ARG NEXT_PUBLIC_SENTRY_DSN
ENV API_INTERNAL_URL=$API_INTERNAL_URL

RUN pnpm run build --filter=@arcula/web...

# ── Stage 3: Production runner ──────────────────────────
FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
# The middleware asks the API whether setup is needed; it reads this at run time.
ARG API_INTERNAL_URL=http://api:3001
ENV API_INTERNAL_URL=$API_INTERNAL_URL

# Create non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 appuser

# Copy standalone server (includes node_modules and server.js). Owned by the
# runtime user so Next can create `.next/cache` (fetch/image cache); as root-owned
# files it logs an EACCES unhandled rejection on every cacheable request.
COPY --from=builder --chown=appuser:nodejs /app/apps/web/.next/standalone ./
# Copy static assets
COPY --from=builder --chown=appuser:nodejs /app/apps/web/.next/static ./apps/web/.next/static

# Switch to non-root user
USER appuser

EXPOSE 3000

ENV HOSTNAME="0.0.0.0"
ENV PORT=3000

CMD ["node", "apps/web/server.js"]
