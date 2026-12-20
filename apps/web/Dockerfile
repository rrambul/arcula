# ── Stage 1: Install dependencies ───────────────────────
FROM node:22-alpine AS deps
RUN corepack enable && corepack prepare pnpm@10.12.3 --activate
WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/web/package.json ./apps/web/
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/shared-utils/package.json ./packages/shared-utils/
COPY packages/shared-validators/package.json ./packages/shared-validators/

RUN pnpm install --frozen-lockfile

# ── Stage 2: Build ──────────────────────────────────────
FROM node:22-alpine AS builder
RUN corepack enable && corepack prepare pnpm@10.12.3 --activate
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/web/node_modules ./apps/web/node_modules
COPY --from=deps /app/packages/shared-types/node_modules ./packages/shared-types/node_modules
COPY --from=deps /app/packages/shared-utils/node_modules ./packages/shared-utils/node_modules
COPY --from=deps /app/packages/shared-validators/node_modules ./packages/shared-validators/node_modules

COPY . .

# Build-time env vars (override at build or provide via --build-arg).
# Next inlines every NEXT_PUBLIC_* value into the client bundle at build time,
# and Railway passes a service variable to a Docker build only when an ARG
# declares it: a NEXT_PUBLIC_* var missing here is empty in production.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_SENTRY_DSN
ARG NEXT_PUBLIC_POSTHOG_KEY
ARG NEXT_PUBLIC_POSTHOG_HOST

RUN pnpm run build --filter=@arcula/web...

# ── Stage 3: Production runner ──────────────────────────
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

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
