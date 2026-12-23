# AGENTS.md

Arcula is a self-hosted, privacy-first personal finance app for the Brazilian market (default locale pt-BR, currency BRL; English is the second locale). It is the open-source fork of a hosted app called Fortuna: one household runs it on its own server with Docker Compose. It is a Turborepo + pnpm monorepo: a NestJS 11 API (DDD + Clean Architecture, built-in accounts) in `apps/api`, a Next.js 15 web app (App Router, React 19, next-intl, PWA) in `apps/web`, and shared packages in `packages/` (Prisma schema, shared types, Zod validators, pure utils). There is no mobile app. Data lives in plain PostgreSQL 16 via Prisma 6, with no RLS: the API's `userId` filters keep users apart. AI is off by default and goes through a provider abstraction in `apps/api/src/infrastructure/ai/` (Anthropic or any OpenAI-compatible server).

## Where to read

- `CLAUDE.md` — the full and authoritative project guide: structure, module and feature registries, architecture patterns, auth, conventions, endpoints, env vars, testing, CI and pitfalls. Read it before you change code.
- `apps/api/AGENTS.md` — backend modules, auth, repositories, DAOs, unit of work, cron jobs, integration tests.
- `apps/web/AGENTS.md` — web features, session, i18n, state, PWA, testing.
- `packages/AGENTS.md` — database, shared-types, shared-validators, shared-utils.
- `docs/ARCHITECTURE.md` — deep architecture; `docs/db-schema.md` — the schema field by field; `docs/adr/` — architecture decision records; `docs/SELF-HOSTING.md` — installing and running an instance.

## Hard rules

- Every user-facing web string goes through next-intl, with the key in BOTH `apps/web/messages/en.json` and `apps/web/messages/pt-BR.json`.
- There is no RLS. Every query on user data filters by `userId`, and every API route that takes an id (path or body) gets a case in `apps/api/test/integration/cross-user-access.int-spec.ts`.
- A user-facing web change bumps `apps/web/package.json` and prepends a matching entry to `apps/web/src/features/changelog/changelog-data.ts`; `nextVersion()` computes the version.
- Import shared code by workspace name (`@arcula/shared-types`, `shared-validators`, `shared-utils`, `database`), never by a cross-package relative path.
- No `@ts-ignore` or `@ts-expect-error`. `as any` is for test mocks only.
- Use cases never inject `PrismaService` (only the backup snapshot and the profile export do); data access goes through repositories and DAOs.
- Icons come from `@tabler/icons-react`, not lucide or Phosphor.
- No user data leaves the server unless the admin turns it on: no analytics, and no outside service called by default except the public CDI/IPCA rates (`MARKET_RATES=off` stops them). The images keep the Prisma and Next.js telemetry off (`pnpm check:telemetry`).

## Commands

`pnpm install` · `pnpm db:generate` · `pnpm dev` · `pnpm build` · `pnpm lint` (tsc) · `pnpm eslint` · `pnpm depcruise` · `pnpm check:size` · `pnpm check:layout` · `pnpm check:telemetry` · `pnpm knip` · `pnpm test`. Per-workspace coverage, integration and E2E commands are in `CLAUDE.md`.
