# AGENTS.md

Arcula is a personal finance app for the Brazilian market (default locale pt-BR, currency BRL; English is the second locale). It is a Turborepo + pnpm monorepo: a NestJS 11 API (DDD + Clean Architecture) in `apps/api`, a Next.js 15 web app (App Router, React 19, next-intl, PWA) in `apps/web`, an Expo mobile app in `apps/mobile`, and shared packages in `packages/` (Prisma schema, shared types, Zod validators, pure utils). Data lives in PostgreSQL via Supabase + Prisma 6, with RLS on every table. AI features go through a provider abstraction in `apps/api/src/infrastructure/ai/`.

## Where to read

- `CLAUDE.md` — the full and authoritative project guide: structure, module and feature registries, architecture patterns, conventions, endpoints, env vars, testing, CI and pitfalls. Read it before you change code.
- `apps/api/AGENTS.md` — backend modules, repositories, DAOs, unit of work, integration tests.
- `apps/web/AGENTS.md` — web features, i18n, state, testing.
- `apps/mobile/AGENTS.md` — Expo app, hooks, form screens, testing gotchas.
- `packages/AGENTS.md` — database, shared-types, shared-validators, shared-utils.
- `docs/ARCHITECTURE.md` — deep architecture; `docs/db-schema.md` — the schema field by field.

## Hard rules

- Every user-facing web string goes through next-intl, with the key in BOTH `apps/web/messages/en.json` and `apps/web/messages/pt-BR.json`.
- Every new database table needs its own RLS migration (see `CLAUDE.md` for the tables that are deliberately different).
- A user-facing web change bumps `apps/web/package.json` and prepends a matching entry to `apps/web/src/features/changelog/changelog-data.ts`; `nextVersion()` computes the version.
- Import shared code by workspace name (`@arcula/shared-types`, `shared-validators`, `shared-utils`, `database`), never by a cross-package relative path.
- No `@ts-ignore` or `@ts-expect-error`. `as any` is for test mocks only.
- Use cases never inject `PrismaService` (only the backup snapshot and the profile export do); data access goes through repositories and DAOs.
- Icons come from `@tabler/icons-react`, not lucide or Phosphor.

## Commands

`pnpm install` · `pnpm db:generate` · `pnpm dev` · `pnpm build` · `pnpm lint` (tsc only, no ESLint) · `pnpm test`. Per-workspace coverage and E2E commands are in `CLAUDE.md`.
