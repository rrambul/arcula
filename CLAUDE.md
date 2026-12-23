# CLAUDE.md - Project Intelligence

## Project Overview

**Arcula** — a self-hosted, privacy-first personal finance app for the Brazilian market (default locale pt-BR, currency BRL, fully i18n'd with English as the second locale). It is the open-source fork of Fortuna, a hosted app: one household runs it on its own server with Docker Compose, and no user data leaves that server unless the admin turns it on (email, AI, off-site backups, Google Drive, error reports); the one default outside request, public CDI/IPCA rates from the Banco Central, stops with `MARKET_RATES=off`, and the images keep the Prisma and Next.js telemetry off (`pnpm check:telemetry`). Tracks spending, income, credit cards, installment purchases, investments, savings goals ("Cofrinhos"), budgets, and purchase wishlists on a monthly basis, plus a pay-yourself-first spending allowance, future-income commitment and a savings projection, with an optional AI copilot (chat assistant, insights, monthly financial review, anomaly detection, health score, budget recommendations, cash-flow forecast, CSV import mapping, receipt scanning, category suggestions). Ships as a Next.js web app (PWA) and a NestJS API with built-in accounts (an admin plus invited members). There is no mobile app and no hosted deployment. See `docs/SELF-HOSTING.md` for installing and running an instance, `docs/SELF-HOSTING-ROADMAP.md` for the fork's plan, `docs/adr/` for the architecture decision records, `UPSTREAM.md` for how Arcula relates to Fortuna, `docs/ARCHITECTURE.md` for deep architecture, and the per-directory `AGENTS.md` files for area-specific knowledge.

**UI vs internal naming**: the UI says Goals/Cofrinhos, Income, and Budgets; the code says `Fund`, `RECEIVABLE`, and `BudgetGroup`. Don't rename code to match UI copy.

## Tech Stack

| Layer | Technology |
|---|---|
| Monorepo | Turborepo + pnpm workspaces (pnpm 10.12.3, Node >=22; CI and images on 24 LTS) |
| Language | TypeScript 5.7+ (strict mode, ES2022 target) |
| Web frontend | Next.js 15 (App Router) + React 19, PWA (manifest + versioned service worker) |
| UI | Tailwind CSS v4 + shadcn/ui + Recharts + **@tabler/icons-react** (not lucide or Phosphor) |
| i18n | next-intl (`messages/en.json` + `messages/pt-BR.json`, default pt-BR) |
| State | TanStack React Query v5 (server state); zustand (shared client state) |
| Forms | React Hook Form + @hookform/resolvers + Zod |
| Backend | NestJS 11 (DDD + Clean Architecture), helmet, compression, cookie-parser, @nestjs/throttler, nestjs-pino |
| Auth | Built into the API: argon2id passwords (`@node-rs/argon2`), 15-minute HS256 access tokens, rotating refresh tokens in an httpOnly cookie |
| AI | Off by default. Anthropic or any OpenAI-compatible server (Ollama, LM Studio, vLLM, …) behind a swappable role-based provider (`apps/api/src/infrastructure/ai/`) |
| Database | PostgreSQL 16 + Prisma 6 ORM (no RLS: the API's `userId` filters isolate users) |
| Email | Optional SMTP via nodemailer (password reset links) |
| Validation | Zod (shared between frontend and backend) |
| Observability | Optional Sentry or GlitchTip (web + api), pino logs with `x-request-id`. No analytics |
| Container | Docker + Docker Compose (`compose.yml`); multi-arch images on GHCR |
| CI | GitHub Actions (Node 24), Dependabot |

## Project Structure

```
/
├── apps/
│   ├── api/                          # NestJS backend (port 3001)
│   │   ├── entrypoint.sh             # Container start: prisma migrate deploy (stops on failure), then node dist/main.js
│   │   ├── test/integration/         # Jest + Postgres specs (http-app.ts boots the real AppModule)
│   │   └── src/
│   │       ├── main.ts               # Bootstrap (imports instrument.ts first)
│   │       ├── app.setup.ts          # Global middleware (helmet, CORS, cookies, 8mb JSON, prefix "/api")
│   │       ├── instrument.ts         # Sentry init
│   │       ├── app.module.ts
│   │       ├── cli/                  # Admin commands built to dist/cli: reset-password, restore-backup, backup-now
│   │       ├── shared/domain/        # Shared kernel: types every domain may use (AppLocale, WriteOptions)
│   │       ├── infrastructure/
│   │       │   ├── ai/               # IAiProvider + AI_PROVIDER symbol, ai-settings, Anthropic, OpenAI-compatible and caching providers
│   │       │   ├── auth/             # AuthConfig, AccessTokens, ActiveUsers, JwtAuthGuard (global), @CurrentUserId, @Public, @AdminOnly
│   │       │   ├── crypto/           # AES-256-GCM helpers (Drive tokens, backups)
│   │       │   ├── filters/          # Global exception filter
│   │       │   ├── i18n/             # normalizeLocale, languageName
│   │       │   ├── ledger/           # linked transactions for investments/goal deposits + linked-rows filters
│   │       │   ├── logging/          # pino + request-id
│   │       │   ├── ownership/        # OwnedRefsService (asserts a client-supplied id belongs to the user)
│   │       │   ├── pipes/            # ZodValidationPipe
│   │       │   ├── prisma/           # PrismaService (singleton), enum-mapping
│   │       │   ├── throttling/       # UserThrottlerGuard (per signed-in caller, else per IP)
│   │       │   └── unit-of-work/     # IUnitOfWork + UNIT_OF_WORK, PrismaUnitOfWork (AsyncLocalStorage)
│   │       └── modules/              # 28 modules — see Module Registry below
│   └── web/                          # Next.js frontend (port 3000)
│       ├── messages/                 # en.json + pt-BR.json (next-intl catalogs)
│       ├── integration-tests/        # Playwright E2E (fixtures, page-objects, mock API server, smoke set)
│       └── src/
│           ├── app/
│           │   ├── (auth)/           # login, signup (?invite=), setup, invite/[token], forgot-password,
│           │   │                     # update-password (?token=)
│           │   ├── (dashboard)/      # home, budget-groups, categories, changelog, chat, credit-cards,
│           │   │                     # funds, import, installments, investments, learn, projection,
│           │   │                     # purchase-lists, purchase-wishlist, review, settings (+ users,
│           │   │                     # google-drive/callback), transactions
│           │   ├── onboarding/, offline/, pwa-icon/[size]/, sw.js/ (service worker route)
│           │   └── manifest.ts, robots.ts (disallow all), apple-icon.tsx, icon.svg
│           ├── components/           # auth, charts, dashboard, layout (sidebar), providers, pwa, ui
│           ├── features/             # 29 feature modules (api/ + components/ + lib/ + index.ts)
│           ├── i18n/                 # next-intl config (locales, cookie/Accept-Language resolution)
│           ├── lib/                  # api-client, auth/ (session, auth-api, route-guard, api-origin),
│           │                         # pwa/ (service worker source, data cache), app-version, utils,
│           │                         # stores/ (zustand), use-dialog-state, use-patch-state, use-table-sort
│           ├── test-utils/           # factories, query stubs, query wrapper, auth helpers
│           └── middleware.ts         # Route protection from the refresh cookie + first-run setup redirect
├── packages/
│   ├── database/                     # Prisma schema + one baseline migration + client re-export
│   ├── shared-types/                 # entities.ts (~50 types) + auth.ts (9) + enums.ts (11 enums)
│   ├── shared-validators/            # 17 Zod schema files (one per entity/feature, + limits)
│   └── shared-utils/                 # benchmark, budget, budget-target, category-icon, cdi,
│                                     # chat-conversation, constants, csv, date, format,
│                                     # installment, investment, planned-vs-realized,
│                                     # system-category, tags, xirr
├── scripts/                          # check-file-size.mjs, check-module-layout.mjs (CI checks)
├── compose.yml                       # postgres, api, web; profiles: https (Caddy), ollama
├── .env.example                      # The operator's settings, copied to .env
├── turbo.json
└── docs/                             # ARCHITECTURE.md, db-schema.md, SELF-HOSTING.md,
                                      # SELF-HOSTING-ROADMAP.md, BACKUP.md, GOOGLE-DRIVE-SYNC.md,
                                      # SECURITY-CHECKS.md, adr/ (architecture decision records)
```

**API module registry** (`apps/api/src/modules/`): full-DDD modules — auth (users, sessions, password resets, invites and the instance's sign-up mode; `AuthController` under `/api/auth`, `AdminController` under `/api/admin`), budget-groups, categories, credit-cards, funds, google-drive (one-way sync to one spreadsheet per month; see `docs/GOOGLE-DRIVE-SYNC.md`), installments, investments, purchase-lists (named lists of things to buy together, each plannable into one month as a wishlist entry priced at the list total), purchase-wishlist, transactions. Application+presentation-only modules (by design): allowance, commitments, summary, health, ai-status (presentation only: `GET /api/ai/status`), profile (repositories but no entities), backup (flat: daily `@Cron` DB snapshot to a local folder and/or an S3-compatible bucket; see `docs/BACKUP.md`), and the AI-backed set — anomalies, budget-recommendations, cashflow, categorize, chat, health-score, import, insights, receipts, review (monthly financial review). Their reads go through DAOs (`application/daos/` + `infrastructure/daos/`, see the DAO pattern below) or another module's exported repository token; their writes go through repositories (chat: `PROPOSED_ACTION_REPOSITORY`, memories, threads; profile: `PROFILE_REPOSITORY` + `AUTH_USERS` for the `users` row). Only the backup snapshot and the profile export read `PrismaService` directly: they dump whole tables. `pnpm check:layout` checks these shapes.

**Web feature registry** (`apps/web/src/features/`): admin (the Users page at `/settings/users`: users, invites, sign-up mode), ai-status (the one-time AI data notice and the Settings AI section), allowance, anomalies, budget-groups, budget-recommendations, cashflow, categories, changelog, chat, commitments, credit-cards, feedback (only a menu link to GitHub issues; there is no feedback server), funds, google-drive, guides (incl. `guides/tour/` coachmarks), health-score, import, insights, installments, investments, notifications, onboarding, profile (Settings, incl. the signed-in devices section), projection (client-side savings projection from the trend, wishlist and goals; no API of its own), purchase-lists, purchase-wishlist, review, transactions.

## Essential Commands

```bash
pnpm install                # Install all dependencies
pnpm db:generate            # Generate Prisma client (required after install, before build)
pnpm dev                    # Run web :3000 + api :3001 (turbo); needs a Postgres and apps/api/.env (CONTRIBUTING.md)
pnpm build                  # Build all packages and apps
pnpm lint                   # Type-check all workspaces (tsc --noEmit)
pnpm eslint                 # ESLint, strict type-checked (eslint.config.mjs; needs pnpm build first); CI fails on any finding
pnpm format                 # Prettier --write (CI runs pnpm format:check and fails on unformatted files)
pnpm depcruise              # Architecture rules in .dependency-cruiser.cjs (layers, PrismaService, AI SDK, feature imports, cycles); CI fails on any
pnpm check:size             # No source file over 300 lines, except the recorded EXEMPT/OVERSIZE lists in scripts/check-file-size.mjs; CI fails on any
pnpm check:layout           # API module layout (full DDD, or application + presentation) per scripts/check-module-layout.mjs; CI fails on any
pnpm check:telemetry        # The images keep Prisma, Next.js and Sentry-build telemetry off (scripts/check-no-telemetry.mjs); CI fails on any
pnpm knip                   # Unused files and dependencies (knip.json); CI fails on any finding
pnpm test                   # All unit tests (Jest + Vitest; no coverage enforcement)
pnpm db:migrate             # Run Prisma migrations (prisma migrate dev)
pnpm db:studio              # Open Prisma Studio
docker compose up -d --build   # Full stack from source (postgres + api + web)

# Per-workspace
cd apps/api && pnpm test:cov            # Jest with 75% coverage gates
cd apps/api && pnpm test:integration    # Jest + Postgres (needs INTEGRATION_DATABASE_URL; see apps/api/AGENTS.md)
cd apps/web && pnpm test:coverage       # Vitest with coverage gates (81/75/75/84)
cd packages/shared-utils && pnpm test:mutation   # Stryker on the money math (installment, cdi, format, investment, budget); mutation score must stay at 80+
cd apps/web && npx playwright test      # E2E (starts the dev server + a mock API on :3001 itself)
cd apps/web && npx playwright test --project smoke-desktop --project smoke-phone   # the smoke set CI runs

# Admin commands, inside the API container
docker compose exec api node dist/cli/reset-password.js you@example.com   # print a one-time reset link
docker compose exec api node dist/cli/backup-now.js                       # write a snapshot now
docker compose exec api node dist/cli/restore-backup.js /backups/<file>   # restore into an empty install
```

## Architecture Patterns

### Backend (NestJS) - Domain-Driven Design with Clean Architecture

Full-DDD modules under `apps/api/src/modules/` follow this 4-layer structure:

```
module/
├── domain/
│   ├── entities/         # Entity class (immutable props, getters, toPlain())
│   └── repositories/     # Repository interface + Symbol injection token
├── application/
│   ├── commands/         # Write use cases (Create, Update, Delete)
│   ├── queries/          # Read use cases (List, GetSummary)
│   └── daos/             # DAO interface + Symbol token for cross-table reads (read models, not entities)
├── infrastructure/
│   ├── repositories/     # Prisma implementation of repository interface
│   ├── daos/             # Prisma implementation of each DAO
│   └── mappers/          # Prisma record -> Domain entity (Decimal -> number)
├── presentation/
│   └── controllers/      # NestJS REST controllers
└── module-name.module.ts
```

Types every domain may use (`AppLocale`, `WriteOptions`) live in the shared kernel `apps/api/src/shared/domain/`: a `domain/` folder imports nothing from `application/`, `infrastructure/` or `presentation/`, and the kernel imports no module (`pnpm depcruise` checks it).

AI-backed and read-only modules intentionally skip the domain layer (no entities, no repositories): they are application + presentation, with their reads in `application/daos/` + `infrastructure/daos/` or served by SummaryModule — this is by design, not debt.

**Key patterns:**

1. **Repository pattern**: interface in `domain/repositories/`, Prisma impl in `infrastructure/repositories/`, bound with a `Symbol` token:
   ```typescript
   export const TRANSACTION_REPOSITORY = Symbol("ITransactionRepository");
   // In module: { provide: TRANSACTION_REPOSITORY, useClass: PrismaTransactionRepository }
   ```
   Use cases never inject `PrismaService`, in any module; the only exceptions are the two whole-table dumps, the backup snapshot and the profile export (plus `ActiveUsers` in `infrastructure/auth/`, which the guard asks whether a user still exists and is enabled). `OwnedRefsService` in `infrastructure/ownership/`, which checks that client-sent ids belong to the caller, queries through `PrismaUnitOfWork` like a repository, so its checks join the open unit of work. Missing data access is a new repository method; rows another module owns come through that module's exported repository token (installments exports `INSTALLMENT_PURCHASE_REPOSITORY` and `INSTALLMENT_TRANSACTION_REPOSITORY` for the transactions module; categories exports `CATEGORY_REPOSITORY` for categorize, receipts and import; purchase-wishlist exports `PURCHASE_WISHLIST_REPOSITORY` for purchase-lists); a read that aggregates over tables no single repository owns, or needs a query-shaped row, gets a DAO (next item).
   **DAO (read side)**: a repository speaks the domain's language and owns the writes; a DAO speaks the database's language and only reads. Interface `I<Name>Dao` + `<NAME>_DAO = Symbol("I<Name>Dao")` in `application/daos/<name>.dao.interface.ts`; Prisma implementation `Prisma<Name>Dao` in `infrastructure/daos/prisma-<name>.dao.ts`, taking `PrismaUnitOfWork` and querying through `this.uow.client` like a repository. One DAO per use case or aggregate, never one per table; it returns plain read-model rows shaped for the query (Decimal → `Number()` inside the DAO, enum fields typed with the Prisma types from `@arcula/database`), never entities, and has no write method. Shared ledger math stays in `infrastructure/ledger/linked-rows.ts` and is called from the DAO with `this.uow.client`. Specs mock the DAO interface with `jest.fn()`; the where-clause assertions live in `prisma-<name>.dao.spec.ts`, built on `new PrismaUnitOfWork(db as any)`. Examples: `MONTHLY_SUMMARY_DAO`, `TREND_SUMMARY_DAO`, `MONTHLY_ALLOWANCE_DAO`, `FUND_SUMMARY_DAO`, `DRIVE_SHEET_DAO`.
   **Unit of work**: writes across several repository calls that must land together go in `await this.uow.run(async () => { ... })` (`@Inject(UNIT_OF_WORK)`). Every Prisma repository takes `PrismaUnitOfWork`, never `PrismaService`, and queries through `this.uow.client`, so it joins the open transaction; inside a repository use `this.uow.transaction(async (db) => ...)` for an interactive transaction and `this.uow.batch((db) => [...])` for independent writes (one round-trip on its own), never `$transaction` directly. Rewriting many rows with a different value each goes through one repository call, never a loop of updates in the use case (see `IInstallmentTransactionRepository.updateEach`, one `UPDATE ... FROM (VALUES ...)` via `Prisma.sql`; raw SQL must set `updated_at` itself). Nested `run` calls join the outer one. Specs fake it as `{ run: jest.fn((work) => work()) }`.
2. **Entity pattern**: classes with `private readonly props`, getters, `toPlain()`, and the methods that own the aggregate's rules (ADR 0007): a method refuses an invalid change with `DomainRuleViolation` (`src/shared/domain/`, answered as 400), and the use case calls it instead of checking the rule itself.
3. **Mapper pattern**: `export const XMapper = { toDomain: (raw): XEntity => … }` (an object, not a class of static methods); always convert `Decimal` with `Number(raw.amount)`. Prisma enums become `shared-types` enums through the typed maps in `infrastructure/prisma/enum-mapping.ts`, never an `as` cast.
4. **Zod validation** at the controller parameter level via `ZodValidationPipe`.
5. **Auth**: global `JwtAuthGuard` via `APP_GUARD` (in the `@Global()` `AuthModule` in `infrastructure/auth/`); `@Public()` for exceptions; `@AdminOnly()` for the install's admins (members get 403); `@CurrentUserId()` for the user id. The guard verifies the HS256 access token (algorithm, issuer and audience pinned to `arcula`), then asks `ActiveUsers` whether the account still exists and is enabled, what its role is and its `tokensValidAfter` cut-off: a database read behind a 30-second per-process cache, never the token, so a role change, a disabled account or a sign-out applies at once. A token issued before `tokensValidAfter` is refused. Anything that changes a user's role, disables or deletes an account, or moves `tokensValidAfter`, calls `activeUsers.forget(userId)`. The profile row is created in the same write as the user (setup or sign-up), so there is no provisioning on first request.
6. **Global prefix** `/api`; rate limiting via `UserThrottlerGuard` ("short" 10/1s, "medium" 100/60s), keyed by a hash of the bearer token once the auth guard accepted it, else by the IP, so a login attempt or a made-up token always counts against its address. Routes that check a password or a token set a tighter `@Throttle` (5 a minute per address); some AI endpoints do too.
7. **User-facing AI endpoints take `?locale=`** (insights, review, cashflow, anomalies, chat, health-score, budget-recommendations) and answer in that language.

### Auth (apps/api/src/infrastructure/auth/ + apps/api/src/modules/auth/)

- **Config** (`auth-config.ts`): `AUTH_SECRET` must be at least 32 bytes or the API refuses to start; `APP_URL` is the origin people open the app at (links in invites and reset emails use it, and `https://` turns on Secure cookies).
- **Sessions**: login, setup and sign-up answer `{ accessToken, expiresIn, user }` and set the refresh token in the `arcula_refresh` cookie (httpOnly, `SameSite=Strict`, path `/`, Secure when `APP_URL` is https; 30 days). Only the SHA-256 of a refresh token is stored. `POST /api/auth/refresh` rotates it inside its family; a token used again after the 10-second grace period revokes the whole family, and one reused within it answers `RefreshRaceException` (401, `code: "REFRESH_RACE"`, cookie kept) only while its session still has a live token, i.e. a rotation revoked it; a token a sign-out, password change or disabled account revoked answers `SIGNED_OUT` at once. The revocation time is read once the family lock is held, so the grace counts from the real rotation. Only `SessionEndedException` (401, `code: "SIGNED_OUT"`) clears the cookie: a refresh that fails for a server reason keeps it, and a transient database error (a transaction past its timeout on an overloaded server, a full pool, the database out of reach; `isTransientDatabaseError` in `infrastructure/prisma/transient-error.ts`) answers 503 with `Retry-After` from the global exception filter, for every route. The rotation builds the new token and access token (`SessionIssuer.prepare`) before its transaction, which holds only the family lock, the conditional revoke and the insert, and never commits more than `REFRESH_DEADLINE_MS` (12 s) after the refresh started: past it the rotation rolls back and answers 503 `SERVER_BUSY` with `Retry-After`, so it cannot revoke a cookie the browser kept after its own 20-second timeout. Keep the browser's timeout clearly above that deadline. A "session" in Settings is one family.
- **Setup**: the first account is the admin, created under a Postgres advisory lock so two setups never make two admins, and only with the one-time code `SetupCode` prints to the API log while no account exists (a new install's address is public within minutes; the code proves the visitor runs the server). The restore CLI takes the same lock. After that, sign-up needs an invite (one-time link, 7 days, optionally locked to an email and a role) unless the admin set the sign-up mode to open (`InstanceSettings`, one row).
- **Passwords**: argon2id with the library defaults; login verifies a dummy hash for an unknown email, so the timing does not tell which emails have accounts. Reset links are one-time tokens (stored hashed): 1 hour when mailed (`POST /api/auth/reset/request`, needs `SMTP_URL`; the answer is the same and comes at once whether or not the email exists), 24 hours when an admin makes one, and the `reset-password` CLI prints one for when nobody can sign in. A reset or a password change signs out the other sessions and invalidates every access token issued before it (`IUserRepository.invalidateAccessTokens` sets `users.tokens_valid_after`; the current tab refreshes once). Signing one device out does the same, since an access token carries no session id.
- **Guessing and forgery**: unauthenticated requests are throttled per address (Caddy supplies the real one; see Docker below); `LoginAttempts` locks an account for 15 minutes after 10 failed sign-ins in 15 minutes, from any address; `Argon2PasswordHasher` runs at most two hashes at once, and sign-up, setup and reset check their token or code before hashing. The global guards run in the order `infrastructure/auth/auth.module.ts` provides them (auth, then the throttler, so a signed-in caller is counted per session). The API parses JSON only, sends no CORS headers, and `SameOriginGuard` refuses auth requests another site started (`Sec-Fetch-Site`). Rotation, sign-out and every revocation (one device, every other device, a password change or reset, disabling a user) take the advisory lock of each family they touch (`lockFamily`, `lockUserFamilies`), so a revocation never misses the token a rotation in flight stores. Admin changes (roles, disabling, deleting, an admin deleting their own account) take one administration lock and re-check the actor, so the install never ends with no admin; demoting or disabling a user deletes their pending invites, and every admin-made reset link is logged.
- **Cleanup**: `PurgeExpiredTokensUseCase` (`@Cron("17 4 * * *")`) deletes refresh tokens, reset links and invites that died more than 7 days ago.

### AI Provider (apps/api/src/infrastructure/ai/)

All AI features go through `IAiProvider` (`AI_PROVIDER` symbol) — never import a vendor SDK or hardcode a model id in feature code. AI is off unless the admin sets `AI_PROVIDER` (`readAiSettings` in `ai-settings.ts`): `anthropic` needs `ANTHROPIC_API_KEY` (or `AI_API_KEY`) and defaults its models (`ANTHROPIC_DEFAULT_MODELS`); `openai-compatible` needs `AI_BASE_URL` and `AI_MODEL` (or `AI_MODEL_FAST` + `AI_MODEL_SMART`), takes `AI_API_KEY` when the server wants one, and has vision only with `AI_MODEL_VISION`. `ai.module.ts` binds `AnthropicAiProvider` (Anthropic SDK) or `OpenAiCompatibleAiProvider` (plain `fetch` to Chat Completions, 5-minute request timeout) behind `AI_BACKEND`, wrapped by `CachingAiProvider` (in-memory, 6h TTL, 500 entries; chat/vision uncached) as `AI_PROVIDER`. Roles: `fast` | `smart` | `vision`, models per role via `AI_MODEL_FAST/SMART/VISION`. Methods: `info()` (provider, endpoint host, models, whether the host is local per `isLocalHost`, whether vision is on; `describeAi` builds it and `GET /api/ai/status` returns it, never the key), `complete()`, `completeWithTools()` (agentic loop, max 6 iterations — used by chat), `completeWithImage()` (receipts; they need a vision model, so `ScanReceiptUseCase` returns an empty result when `info().vision` is false). With AI off the provider reports disabled (`isEnabled()` false) and its methods throw 503; most features check `isEnabled()` first and fall back to an empty or rule-based result (categorize, receipts, chat, anomalies, cashflow, budget-recommendations, health-score, import), so only insights and review answer 503. Prompt language comes from `languageName(locale)` in `infrastructure/i18n/locale.ts` (a missing or unknown `?locale=` means Brazilian Portuguese, the same default as `normalizeLocale`); a model answer that should be JSON goes through `parseModelJson` in `infrastructure/ai/model-json.ts` (strips code fences, returns `null` when unparseable). Don't re-declare either in a module.

### Frontend (Next.js) - Feature-based Architecture

Each feature under `apps/web/src/features/` has `api/` (React Query hooks), `components/`, `lib/` (pure helpers with colocated unit tests) and an `index.ts` barrel. Another feature imports it only through that barrel, or takes a hook straight from its `api/` folder when the barrel would close an import cycle (`pnpm depcruise` checks both, and fails on cycles); its `components/` and `lib/` are private. Keep one component per file (`<feature>-<part>.tsx`); the page-level list component holds state, data hooks and layout, and a dialog that owns a mutation is its own component taking `{ target, onClose }` (see `features/installments/` for the reference shape).

1. **React Query hooks**: query keys `["entity-name", filters]`; mutations invalidate related keys on success (mutating transactions must also invalidate `["summary"]`). Queries use `networkMode: "offlineFirst"` (offline, the service worker answers with the last data it kept) and mutations `networkMode: "always"` (offline, a write fails at once; writes are never queued).
2. **API client** (`@/lib/api-client`): `get/post/patch/delete`, calls `/api` on the same origin (Next rewrites `/api/*` to `API_INTERNAL_URL`, so the refresh cookie is first-party and there is no CORS), injects the access token from `lib/auth/session.ts`, refreshes once and retries on a 401, throws `ApiError(message, status, requestId, errors, code)` capturing the `x-request-id` header (correlates with API logs/Sentry) and the API's machine-readable `code` when the body has one (e.g. `SIGNED_OUT`, `REFRESH_RACE`).
3. **Session** (`src/lib/auth/`): `session.ts` keeps the access token in module memory only (the refresh token never reaches JavaScript) and refreshes it before it expires, one request at a time per tab and across tabs (a Web Lock), and tells the other tabs about a sign-out (`BroadcastChannel`). A refresh that gets a 5xx, a network error or a lost race (`code: "REFRESH_RACE"`) is retried after 0.5, 1.5 and 3 s or the server's `Retry-After` when longer, inside the lock, with no retry starting more than 7 s after the first attempt (inside the server's 10-second grace), and then throws without touching the session; only another 401 signs out. Each request gives up after 20 s (`AbortSignal.timeout`), so the lock is never held for good; that stays clearly above the API's 12-second `REFRESH_DEADLINE_MS`, past which the server rolls a rotation back. After a refresh gives up, `refreshSession` answers the same failure for 10 s (or the server's `Retry-After`, up to 60 s) without sending anything, so React Query's retries and the API client's refresh-after-401 do not stack new rounds on a busy server. `auth-api.ts` calls the `/api/auth/*` routes; `useAuthUser` and `useAuthStatus` read the user and the instance's status. `src/middleware.ts` uses `route-guard.ts`: with no `arcula_refresh` cookie a visitor goes to `/login`, or to `/setup` while the install has no account; with one, the auth pages send them to `/`. The cookie's presence is all the middleware checks; the API checks the token. On sign-in and sign-out the React Query cache, the per-user localStorage entries and the service worker's data cache are cleared (`clear-user-data.ts`, `SessionCleanupProvider`, `lib/pwa/data-cache.ts`).
4. **i18n**: every user-facing string via next-intl — `useTranslations("ns")` in client components, `getTranslations` server-side. **Keys must be added to BOTH `messages/en.json` and `messages/pt-BR.json`** (`src/lib/messages-parity.test.ts` fails on a key present in only one). Locale: `locale` cookie, else Accept-Language, default pt-BR.
5. **Icons**: import from `@tabler/icons-react`, typically aliasing the `Icon`-prefixed export (`IconPlus as Plus`). Outline icons use the default 2px stroke; `stroke={2.5}` for a bolder one, the `IconXFilled` export for a solid one. An icon with no size class follows the text size (a `.tabler-icon` rule in `globals.css`), so give it `h-4 w-4`/`size-4` when it must not.
6. **Sidebar nav**: register new pages in the `navGroups` array in `src/components/layout/sidebar.tsx` (grouped Overview/Money/Plan; the rarely visited Setup pages, Categories and Import, are `setupNavGroup`, listed in the account fold above Settings, which opens on its own on those pages; labels are `nav.*` i18n keys). `sidebar.tsx` holds the state and renders the three navigation surfaces (desktop rail, mobile drawer, mobile bottom nav) from `sidebar-nav.tsx`, `sidebar-nav-link.tsx`, `sidebar-account-menu.tsx` and `sidebar-bottom-nav.tsx`.
7. **Guides**: user-facing features get a guide entry in `features/guides/guide-content.ts` (help dialogs, `?guide=<key>` deep links, `/learn` hub) and optionally a coachmark tour step.
8. **"use client"** on interactive components; shadcn/ui primitives in `src/components/ui/` (incl. the shared icon `StatTile`, the icon-less `FigureTile`, `FieldError` for a form field's `<p id="…-error">`, and `AiCardShell`, the four-state header/skeleton/retry/empty shell every AI card renders its result slot inside); sortable tables use `useTableSort` from `src/lib/use-table-sort.ts` with the row shaping and comparators in the feature's `lib/`; `cn()` from `@/lib/utils` — it runs tailwind-merge, so a `text-*` size placed after `leading-*` silently drops the line height.
9. **Mutation errors**: the global `MutationCache.onError` in `components/providers/query-provider.tsx` toasts every failed mutation. Don't add `toast.error` in `onError` (two toasts for one failure); a mutation that shows its own, more specific message sets `meta: { suppressErrorToast: true }` in its hook. `await x.mutateAsync()` in an event handler goes in try/catch with an empty catch (`// The global mutation handler already showed the error.`) so the dialog stays open and nothing rejects unhandled — or use `mutate(..., { onSuccess })`.
10. **Client state**: `useState` by default. State several pages share goes in a zustand store in `src/lib/stores/`: the selected month (`useSelectedMonth()`; `MonthSelector` (`components/ui/month-selector.tsx`) takes no props, so never add a page-local `month` state), app-wide dialogs/commands (`useUiStore`: `openNewTransaction(type?)`, `requestMonthlyReview()`), and per-browser preferences (`createPersistedValue` + `usePersistedValue`; keep a pref's existing localStorage key and format). Never put server data in a store (React Query owns it) and never use `window` `CustomEvent`s to talk between components. Page-scoped callbacks go in a feature-local context (see `WishlistActionsProvider`). Inside one page: a page's dialogs are one `useDialogState<{ create: undefined; edit: X; … }>()` from `@/lib/use-dialog-state` (one modal at a time; never a `showCreate` flag plus an `editTarget`/`deleteTarget` per dialog). Give each dialog the handlers for its own kind, `onOpenChange={dialog.onOpenChange("edit")}` / `onClose={dialog.onClose("delete")}`, so a dialog whose request finishes late can't close the one opened since. A "Delete X?" confirmation renders `ConfirmDeleteDialog` (`components/ui`) and keeps only its mutation; related independent fields (tab, sort, view, search) are one `usePatchState({...})`; fields with rules between them (a tab change that resets filters, a wizard's steps, a chat's thread/messages/proposals) are a `useReducer` whose reducer is a pure, tested function in the feature's `lib/` (see `transaction-view.ts`, `import-wizard.ts`; the chat's `chatConversationReducer` lives in shared-utils). Tests: `__mocks__/zustand.ts` resets every store after each test; set state with `useXStore.setState(...)`.
11. **Forms**: React Hook Form + `zodResolver`, no casts. Auth and password forms share their schemas and error message helper (`authErrorKey`) in `src/lib/auth-forms.ts` (messages are i18n keys). A schema with `.default(...)` has different input and output types: type the form `useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>`.
12. **PWA**: the service worker is served by `src/app/sw.js/route.ts` from `src/lib/pwa/service-worker-source.ts`, with the app version in its cache names, so each release installs a new worker that waits for the user to accept the update prompt. It caches `/_next/static/*` first, keeps the last answer of each `GET /api/*` (never `/api/auth`) and each page for offline reading, and never caches or queues a write. `components/pwa/` holds the install banner, the iOS hint, the offline banner and the update prompt.
13. **Meaning colors**: income/gain/reached is `positive`, loss/overdue/over-budget/below zero `negative` (ordinary spending is not a problem: it reads in ink with a "−" from `moneyOut`/`signedMoney` in `src/lib/money-sign.ts`, and the trend chart draws it in the neutral `inkSeries`), caution `warning`, neutral info `info`, each with a `-muted` chip background (`text-positive`, `bg-negative-muted`, `border-warning/30`, `bg-negative/[0.06]`; tokens in `src/styles/globals.css`, AA on card, background and muted). The brand (the chest mark, ink and ultramarine, Manrope) is in `docs/BRAND.md`; draw the mark only through `lib/brand/mark.ts` (`LogoMark`, `brand-icon.ts`). Never write a raw light/dark pair such as `text-red-700 dark:text-red-400` for a meaning: `pnpm eslint` (and `next build`) fail on `dark:text-`/`dark:border-` green/emerald/red/rose/amber/yellow and `dark:bg-…-950`. Decorative palettes (investment types, category and user-picked colors, chart series) stay raw.

### Shared Packages

Import via workspace names: `@arcula/shared-types`, `shared-validators`, `shared-utils`, `database`. Never cross-package relative paths. shared-utils includes date math, pt-BR formatting (`formatCurrency`, `formatDate`, `round2`, `round4`, `signedPercent`), installment distribution, CDI/benchmark/XIRR calculations, CSV parsing, the system category names (`system-category.ts`), and pure helpers the web renders from: `realizedShare`, `isStale`/`STALE_DAYS`, `investedAmount`, `portfolioBreakdown`, `isSavingsBudget`, `assignedIdsFor`, `parseTags`, `chatConversationReducer`. A helper the web and the API both need lives here, never in two places.

## Database Schema

**24 models, 15 enums.** Plain PostgreSQL 16, one baseline migration (`packages/database/prisma/migrations/20261220000000_baseline`). Full field-level detail in `docs/db-schema.md`.

**Enums:** `TransactionType` (EXPENSE, RECEIVABLE), `TransactionStatus` (PLANNED, PAID, RECEIVED, OVERDUE), `CategoryType`, `InvestmentType` (11 values incl. FII, ETF, CRYPTO, POUPANCA, PREVIDENCIA, COE), `MovementType` (APORTE, RESGATE, PROVENTO, MARCACAO), `Liquidity`, `BenchmarkType` (CDI, IPCA, PREFIXED, IBOV), `RecurrenceFrequency` (MONTHLY, YEARLY), `BudgetGroupSource` (CATEGORIES, INVESTMENTS, FUND_DEPOSITS), `UserRole` (ADMIN, MEMBER), `SignupMode` (INVITE_ONLY, OPEN), `ChatRole` (USER, ASSISTANT), `AssistantMemoryKind` (GOAL, PREFERENCE, FACT, CONSTRAINT), `ProposedActionStatus` (PENDING, EXECUTING, CONFIRMED, REJECTED, EXPIRED, FAILED), `DriveConnectionStatus` (ACTIVE, REVOKED).

**Models:**
- `User` (users) — the login: lowercase `email` (unique), argon2id `passwordHash`, `role` ADMIN/MEMBER, `disabledAt` (a disabled user can't sign in or refresh), `tokensValidAfter` (access tokens issued before it are refused: set by a password change or reset and by signing a session out). Cascade-parent of its profile, sessions, reset links and the invites it created. Deleting the row deletes the account and everything the user owns.
- `RefreshToken` (refresh_tokens) — one row per issued refresh token: `tokenHash` (SHA-256, unique), `familyId` (every token rotated from one sign-in), `expiresAt`, `revokedAt`, `userAgent`.
- `PasswordResetToken` (password_reset_tokens) — one-time reset link: `tokenHash`, `expiresAt`, `usedAt`.
- `Invite` (invites) — one-time sign-up link: optional `email` lock, `role`, `tokenHash`, `expiresAt`, `usedAt`, `createdById`.
- `InstanceSettings` (instance_settings) — one row (`id` 1): the sign-up mode, `INVITE_ONLY` by default.
- `Profile` (profiles) — id = `users.id` (Cascade from `User`); `displayName`, `currency`, `onboardedAt`; cascade-parent of all finance data.
- `Category` (categories) — icon/color; optional `budgetGroupId`; `starterKey` (the starter it was seeded as, cleared on a rename) lets its name follow the user's language.
- `BudgetGroup` (budget_groups) — standing default `monthlyTarget`, `sourceType`, position; groups categories/investments/funds.
- `BudgetGroupMonthlyTarget` (budget_group_monthly_targets) — sparse per-month override of a group's target, unique on `(budgetGroupId, month)` where `month` is `YYYY-MM`; the monthly summary resolves override-or-default.
- `Transaction` (transactions) — core record; category required, optional creditCard/fund (SetNull) and installmentPurchase (Cascade); `recurringGroupId` + `recurrenceFrequency`, `tags String[]`. Also optional `investmentId` / `investmentMovementId` / `fundContributionId` (all Cascade): the row an investment's opening amount, an aporte/resgate, or a goal deposit wrote into the month (see the pitfall below).
- `CreditCard` (credit_cards) — brand, limit, closing/due day, color, icon.
- `InstallmentPurchase` (installment_purchases) — auto-generates child transactions; optional creditCard/fund; `isPlanned` for a purchase not yet made (the parcelas are generated identically, so every report answers "what if I buy this" — see the pitfall below).
- `Investment` (investments) — portfolio fields (currentValue, institution, maturity, liquidity, quantity/unitPrice `Decimal(18,8)`, benchmark), self-relation `parentId` for contributions, `isPlanned`.
- `InvestmentMovement` (investment_movements) — typed movements per investment.
- `Fund` (funds) — savings goal; target/deadline; `isPlanned`; self-relation for contributions; linked transactions/installments/wishlist items.
- `PurchaseWishlistItem` (**purchase_wishlist** — not `purchase_wishlist_items`) — price, plannedDate, `category` SHORT_TERM/LONG_TERM (the UI's "Term"), `tier` ESSENTIAL/QUALITY_OF_LIFE/LUXURY (the UI's "Category"), `paymentMethod` (PIX/CREDIT_CARD/DEBIT_CARD/BOLETO/CASH from `WISHLIST_PAYMENT_METHODS`, null = not decided) and `installments` (1..48, default 1) as a note on how it will be paid (scheduling and the fit math still use the full price), position, purchased/`purchasedAt`, optional fundId, optional `transactionId` (set when the item is scheduled as an expense), optional unique `purchaseListId` (Cascade: the purchase list this entry stands for; its price and title follow the list).
- `PurchaseList` (purchase_lists) — a named list of things to buy together (name, notes). Planned into one month as the `PurchaseWishlistItem` that points at it; the API re-prices that entry (and re-titles it on a rename) in the same unit of work as every list change.
- `PurchaseListItem` (purchase_list_items) — one line of a list: name, `unitPrice`, `quantity`, `bought`, store, link, notes, position; Cascade from its list.
- `ChatThread` (chat_threads) + `ChatMessage` (chat_messages) — saved assistant conversations; threads auto-titled from the first question, messages cascade from the thread.
- `AssistantMemory` (assistant_memories) — durable facts the assistant recalls between conversations; capped per user (oldest pruned), `sourceThreadId` null when the user wrote it by hand.
- `ProposedAction` (proposed_actions) — a database write the assistant wants to make, held until the user approves it by id (see the propose-only pitfall).
- `GoogleDriveConnection` (google_drive_connections) — one per user: Google email, AES-256-GCM-encrypted refresh token, Drive folder id, `autoSync`, `locale` of the sheet labels, `status` ACTIVE/REVOKED, `lastSyncedAt`/`lastError`, and `syncLockedUntil` (a conditional-update lock so a manual sync and the cron never write the same user at once). No route returns the token.
- `DriveMonthSheet` (drive_month_sheets) — one row per synced month, unique on `(userId, month)`: the spreadsheet id and the fingerprint of the rows it was written from. Belongs to its `connectionId` (Cascade), so disconnecting or switching Google account drops it, and a sync still running for the old connection can't save one.

**Conventions:** UUID PKs; `Decimal(12,2)` for money (`18,8` for quantity/unitPrice); `@map`/`@@map` snake_case; `createdAt`/`updatedAt` timestamps; Cascade from Profile (and from User to Profile), SetNull on optional relations. **There is no RLS**: the browser never reaches the database, and the API's `userId` filters are the only wall between the users of one install. Every query on user data filters by `userId`, and every route that takes an id gets a case in `apps/api/test/integration/cross-user-access.int-spec.ts` (see Testing). A schema change ships with its migration on top of the baseline (`pnpm db:migrate`); CI fails on drift between the migrations and `schema.prisma`.

## Coding Conventions

### TypeScript
- Strict mode with `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`, `noFallthroughCasesInSwitch`.
- `import type { ... }` where possible. No `@ts-ignore`/`@ts-expect-error` anywhere — keep it that way. An `eslint-disable-next-line` needs `-- <reason>` on the same line, and only where the code is right and the rule cannot know it.

### Naming
- Files kebab-case; classes PascalCase; repository interfaces `I`-prefixed; Symbols UPPER_SNAKE_CASE; enums PascalCase with UPPER_SNAKE_CASE values.

### API Endpoints
- REST under `/api`; `ParseUUIDPipe` for UUID params; `ZodValidationPipe` for bodies/query. Month format: `YYYY-MM`.

### File and component organization
Several files once grew past 800–1,200 lines with five or six components, inline dialogs and copied math (installment, investment and transaction lists). They were split in Oct 2026; keep them that way.
- **One component per file.** Don't add a second component to a file "because it's small"; give it its own `<feature>-<part>.tsx`. Private sub-components of a few lines that only make sense inside their parent are the exception, not the habit.
- **Size is a signal.** A component file past ~300 lines, a component with more than ~8 `useState`, or a component that renders more than one view/dialog should be split before you add to it. Data files are exempt (changelog-data, guide-content, shared-types entities, the chat action registry). `pnpm check:size` (CI) fails on any source file over 300 lines that is not on its EXEMPT list (data) or its OVERSIZE list (older files, each capped at its recorded length until it is split).
- **Container and parts.** The page-level component holds state, data hooks and layout. Cards, rows, stat strips, views, filter bars and empty states are their own files. A dialog that owns a mutation is its own component taking `{ target, onClose }`.
- **Logic out of JSX.** Derivations (totals, filters, sorting, grouping, payloads, parsing) go in the feature's `lib/` as pure functions with unit tests. Search the feature's `lib/` and shared-utils before writing one: most "new" math already exists.
- **No copies.** If a helper or component is needed by two features, move it: `packages/shared-utils` when the web and the API share it, `apps/web/src/components/ui` or `src/lib` when only the web does. Never paste it into the second feature.
- **Repetition becomes data.** Three or more near-identical buttons, tiles, tabs or options become a small component or an array you map over.
- **Related state together.** Many fields of one form go in one object, a reducer or a custom hook, not ten separate `useState` calls.
- **Readable lines.** One icon import per line (keep the `XIcon as X` aliases). Prettier wraps code at 100 columns; run `pnpm format` instead of wrapping by hand.
- **Comments move with their code.** When you extract or split, keep every comment that explains *why* next to the code it explains, word for word.
- **Refactors change no behavior.** Keep public exports, keep rendered text/classes/aria/i18n keys identical, let the existing tests pass unchanged, and list any bug you find instead of fixing it in the same change.

### Commits
- Conventional commit messages (`feat:`, `fix:`, `docs:`, …): the `commitlint` CI job checks every commit of a pull request (`commitlint.config.mjs`; body and footer line length are not limited).

### Shipping user-facing web changes
- **Bump `apps/web/package.json` version and prepend a matching entry to `apps/web/src/features/changelog/changelog-data.ts`** (`{ version, date, items: [{ type: "added"|"improved"|"fixed", en, pt }] }`). The version reaches the client via `NEXT_PUBLIC_APP_VERSION` (injected by next.config.ts — never set manually).
- **The version follows what the release ships**, and `nextVersion()` in `changelog-data.ts` computes it — don't eyeball the entry above and add one:
  - any `added`/`improved` item → **minor** bump, patch reset: `0.3.1-beta.1` → `0.4.0-beta.1`
  - only `fixed` items → **patch** bump: `0.3.0-beta.1` → `0.3.1-beta.1`
  - the counter always restarts at `-beta.1`; the number carries the meaning, not the counter. `-beta` stays until the 1.0 release — `IS_BETA` (`src/lib/app-version.ts`) reads it to render the Beta notice.
- `changelog-version.test.ts` enforces all of it: package version matches the newest entry, versions never repeat or walk back, and each bump matches the item types (from 2026-08-25 on). Reading the last line and adding one is how `0.2.52` stayed frozen for 21 straight releases.
- The web version is the app's changelog version. Docker images are tagged by the git tag (`v*.*.*`) that `release.yml` builds; see CI Pipeline.

## Environment Variables

The operator's file is `.env.example` (copied to `.env` next to `compose.yml`). `compose.yml` sets `DATABASE_URL`, `DIRECT_URL`, `API_PORT`, `BACKUP_DIR` and `API_INTERNAL_URL` for the containers itself. For local development, `apps/api/.env` holds the API's variables (see `CONTRIBUTING.md`).

```
# Required
APP_URL=                         # Origin people open the app at, no trailing slash (default http://localhost:3000). Links in invites and reset emails use it; https:// turns on Secure cookies
AUTH_SECRET=                     # Signs access tokens. At least 32 bytes (openssl rand -hex 32); the API refuses to start without it
POSTGRES_PASSWORD=               # compose.yml only: the database password

# Database (API)
DATABASE_URL=                    # Prisma connection
DIRECT_URL=                      # Prisma direct connection (migrations); the same URL in compose.yml

# API
PORT= / API_PORT=                # Listen port (PORT wins; default 3001)
TRUST_PROXY_HOPS=                # Express trust-proxy hop count (compose sets 1: Caddy sets X-Forwarded-For, the web container passes it on; 0 disables, the default outside compose is 1)
SENTRY_DSN=                      # API Sentry or GlitchTip DSN (off if empty)
MARKET_RATES=                    # on (default) | off. off: BcbCdiService asks api.bcb.gov.br nothing; the built-in CDI rate stands in (rateDate "fallback") and IPCA comparisons are left out. Any other value stops the API at boot

# Email (optional)
SMTP_URL=                        # e.g. smtps://user:pass@smtp.example.com:465. Without it reset links come from the admin or the CLI
MAIL_FROM=                       # Sender (default "Arcula <no-reply@localhost>")

# AI (optional, off unless AI_PROVIDER is set)
AI_PROVIDER=                     # anthropic | openai-compatible
ANTHROPIC_API_KEY=               # anthropic (AI_API_KEY also works)
AI_BASE_URL=                     # openai-compatible: API root, e.g. http://ollama:11434/v1
AI_API_KEY=                      # openai-compatible: only when the server wants one
AI_MODEL=                        # openai-compatible: model for every role without its own
AI_MODEL_FAST= / AI_MODEL_SMART= / AI_MODEL_VISION=   # Per-role models; openai-compatible has vision (receipt scans) only with AI_MODEL_VISION

# Backups
BACKUP_DIR=                      # Local folder for snapshots (compose.yml sets /backups, a volume)
BACKUP_ENCRYPTION_KEY=           # 32-byte key (64-hex or base64); snapshots are AES-256-GCM encrypted when set. A malformed key stops the API at boot
BACKUP_RETENTION=                # Snapshots each target keeps (default 30)
BACKUP_S3_BUCKET= / BACKUP_S3_ACCESS_KEY_ID= / BACKUP_S3_SECRET_ACCESS_KEY=   # An S3-compatible target (all three needed)
BACKUP_S3_ENDPOINT= / BACKUP_S3_REGION= / BACKUP_S3_PREFIX=                   # Optional: endpoint (MinIO, B2, R2), region (default us-east-1), key prefix

# Google Drive sync (optional)
GOOGLE_CLIENT_ID= / GOOGLE_CLIENT_SECRET=             # Google OAuth web client
GOOGLE_REDIRECT_URI=             # <APP_URL>/settings/google-drive/callback, exactly as registered in Google Cloud
GOOGLE_TOKEN_ENCRYPTION_KEY=     # 32-byte key (64-hex or base64): encrypts refresh tokens, signs the OAuth state. Drive sync is off (status `available: false`, other endpoints 503) unless all four are set

# Web (build time and server)
API_INTERNAL_URL=                # Where the Next server reaches the API (default http://localhost:3001; the Docker image is built with http://api:3001). Read at build time for the /api rewrite; turbo.json passes it to the build
NEXT_PUBLIC_SENTRY_DSN=          # Web Sentry or GlitchTip DSN (off if empty; a build arg in the web Dockerfile)

# Compose only
SITE_ADDRESS=                    # What Caddy serves: a domain (HTTPS with its own certificate) or :80 (plain HTTP, the default)
HTTP_PORT= / HTTPS_PORT=         # Caddy's host ports (default 80 / 443). Caddy is the only published service
ARCULA_VERSION=                  # Image tag to pin (default latest)
```

## Adding a New Feature (Step-by-Step)

### Backend Module
1. Scaffold `apps/api/src/modules/<feature>/` per the 4-layer structure above (or application+presentation only for read-only/AI features).
2. Zod schema in `packages/shared-validators/src/<feature>.ts`, export from `index.ts`.
3. Types in `packages/shared-types/src/entities.ts`, export from `index.ts`.
4. Prisma model in `packages/database/prisma/schema.prisma` with a `userId` relation to `Profile` (Cascade); `pnpm db:migrate` + `pnpm db:generate`.
5. Import the module in `apps/api/src/app.module.ts`.
6. Colocated `.spec.ts` per use case (mock the repository or DAO interface, never Prisma).
7. Every route that takes an id (path or body) gets a case in `apps/api/test/integration/cross-user-access.int-spec.ts`. A table that must be in backups goes in `BACKUP_TABLES` and `RESTORE_ORDER` (`modules/backup/`).

### Frontend Feature
1. `apps/web/src/features/<feature>/` with `api/use-<feature>.ts`, `components/`, `index.ts`.
2. Page under `apps/web/src/app/(dashboard)/<feature>/page.tsx`.
3. Sidebar `navGroups` entry + `nav.*` keys in **both** message catalogs.
4. All strings i18n'd in both `en.json` and `pt-BR.json`; guide entry in `features/guides/guide-content.ts` if user-facing.
5. Colocated `.test.tsx` files; version bump + changelog entry before shipping.

## Testing

| Framework | Scope | Location | Run |
|-----------|-------|----------|-----|
| Jest | API use cases, guards, providers (~260 spec files) | `apps/api/src/**/*.spec.ts` | `pnpm test` / `pnpm test:cov` (apps/api) |
| Vitest | Web unit (~280 files) | `apps/web/src/**/*.test.{ts,tsx}` | `pnpm test` / `pnpm test:coverage` (apps/web) |
| Vitest | shared-utils (~16) + shared-validators (~17) | `packages/*/src/*.test.ts` | `pnpm test` (each package) |
| Playwright | E2E, ~170 tests / 34 spec files; CI runs only the smoke set | `apps/web/integration-tests/` | `npx playwright test` (apps/web) |
| Jest + Postgres | API over HTTP (auth flow, admin, cross-user access), raw SQL, rollbacks, races, backup/restore | `apps/api/test/integration/*.int-spec.ts` | `pnpm test:integration` (apps/api, needs `INTEGRATION_DATABASE_URL`) |

- **Coverage gates** (enforced only by the coverage commands, which CI runs for every workspace): api 75/75/75/75; web 81/75/75/84 (ratcheted — raise as gaps close, never lower); shared packages 75 across the board.
- **Mutation tests** (`packages/shared-utils/stryker.config.mjs`, `pnpm test:mutation`, in CI): Stryker mutates `installment.ts`, `cdi.ts`, `format.ts`, `investment.ts` and `budget.ts` and fails below a score of 80. A surviving mutant is a money bug the tests would not catch: add the test that kills it.
- **Backend tests** mock repository and DAO interfaces via `jest.fn()` (never Prisma, except inside a `prisma-*.repository.spec.ts` / `prisma-*.dao.spec.ts`, which fakes the client behind `new PrismaUnitOfWork(db as any)`). `as any` acceptable in test mocks only.
- **Every route that takes an id answers 404 for another user's id** and changes nothing: `test/integration/cross-user-access.int-spec.ts` proves it for each route against the real `AppModule`. Add a case when you add a route that takes an id (path or body). With no RLS, this suite is what proves user isolation.
- **API integration tests** run real repositories and use cases on a throwaway Postgres, for what a mock cannot prove: raw SQL (`updateEach`), unit-of-work rollbacks, conditional-update races (`raceOnLockedRow` holds the row lock until both requests wait on it), and whole flows over HTTP. `test/integration/http-app.ts` boots the real `AppModule` with the real guard, cookies and rate limits and every outside service off (`client()` gives each call a new client address); `auth-flow`, `admin`, `backup-restore` and `delete-account` use it or the real use cases. They truncate the database, so `test/integration/database.ts` refuses any URL that is not local with a name ending in `_test`. Add one when you write raw SQL or a rollback the use case depends on. Local run: see `apps/api/AGENTS.md`.
- **Web tests**: see the frontend conventions below; shared factories/stubs in `src/test-utils/`.
- **E2E** runs against a mock API server (`integration-tests/mock-api-server.ts`, started by `global-setup.ts` on the port of `API_INTERNAL_URL`, default 3001) that answers the `/api/auth/*` routes; each spec mocks the data routes in the browser. No database or real API is needed. CI's `e2e-smoke` job runs only the smoke set (`integration-tests/smoke/`, projects `smoke-desktop` and `smoke-phone` at 375 px, with `@axe-core/playwright` accessibility checks); the rest runs locally. Follow the `/playwright-patterns` skill; two hard rules: manual `browser.newContext()` must pass `{ locale: 'en-US' }`, and never use loose `/add|new|create/i` button selectors (the sidebar's "Quick add"/"Add" match first).

### Frontend Test Conventions (Vitest)

**Global setup** — `vitest.setup.ts` resets the session store after each test (`resetSessionForTests()`, so each test starts signed out) and auto-mocks `zustand` (store reset), `next-themes`, `@/hooks/use-mobile`, `next-intl` (resolves keys against `messages/en.json`) and the guides tour provider (`useTour`). Override per-test with `vi.mocked()`; opt out with `vi.unmock()`.

**Shared test utilities** (`src/test-utils/`):
- **Factories**: `makeCategory()`, `makeTransaction()`, `makeCreditCard()`, `makeFund()`, `makeInvestment()`, `makeInstallmentPurchase()`, `makeWishlistItem()`, `makeCdiYield()`, `makeMonthTrendItem()`, … — pass only overrides.
- **Auth helpers** (`src/test-utils/auth.ts`): `makeAuthUser()`, `makeAuthSession()`, `makeManagedUser()`, `makeInvite()`, `makeSession()`, `jsonResponse()` for a mocked `fetch`, and `stubWebLocks()` / `restoreWebLocks()` (happy-dom has no usable `navigator.locks`).
- **Query stubs**: `useQueryStub(data)`, `useQueryLoadingStub()`, `useQueryErrorStub(message)`; **mutation stub**: `useMutationStub()`.
- **Query wrapper**: `createQueryWrapper()` for `renderHook`.

**Assertion style** — jest-dom matchers (`toBeInTheDocument()`, `not.toBeInTheDocument()`).

**Interactions and queries** — drive the UI with user-event (`renderWithUser(ui)` from `@/test-utils`, or `userEvent.setup()` before render; await every `user.*` call), never `fireEvent` (ESLint bans it in web tests; a native color/range input or drag and drop disables the rule with a reason), and find elements with accessible queries (`getByRole`, `getByLabelText`, `within`), keeping `querySelector` only for what has no accessible handle (an SVG path, a `data-tour` attribute), with a comment why.

**What stays inline**: `vi.mock()` calls (Vitest hoists them), including `vi.mock("@/lib/api-client", ...)` in hook tests and `vi.mock("@arcula/shared-utils", ...)` where formatCurrency varies by test. Mock shared-utils by spreading the real module (`async (importOriginal) => ({ ...(await importOriginal()), formatCurrency: ... })`) — a partial object mock turns every helper the code under test starts using later (e.g. `toUtcMonth`) into `undefined` and breaks unrelated tests. Factories/stubs/wrappers import from `@/test-utils`.

## CI Pipeline

GitHub Actions (`.github/workflows/ci.yml`), on push/PR to `master`:
1. **commitlint** (pull requests only) — every commit message of the PR is a conventional commit.
2. **test** — install, `pnpm format:check` (Prettier), `prisma generate`, build shared packages, `pnpm depcruise` (architecture rules), `pnpm check:size`, `pnpm check:layout`, `pnpm check:telemetry`, `pnpm knip`, run all unit suites with coverage gates (api, web, shared-utils, shared-validators), and Stryker mutation tests on shared-utils' money math (`test:mutation`, score 80 or more).
3. **integration** — Postgres 16 service, `prisma migrate deploy`, a `prisma migrate diff --exit-code` drift check against `schema.prisma`, then the API integration suite. A migration that fails or drifts fails the run.
4. **build** (needs test) — `pnpm build` + `pnpm lint` + `pnpm eslint`.
5. **e2e-smoke** (needs test) — installs Chromium and runs the Playwright smoke set (`--project smoke-desktop --project smoke-phone`) against the mock API; uploads the report on failure.

A second workflow, **Security** (`.github/workflows/security.yml`, on push/PR and every Monday), runs gitleaks over the git history and `pnpm audit --audit-level high`, plus CodeQL when the repository is public. Ignored advisories and how to clear an audit finding: `docs/SECURITY-CHECKS.md`. **Dependabot** (`.github/dependabot.yml`) opens grouped weekly updates for npm (production and development minor/patch groups; each major on its own), GitHub Actions and the Docker base images.

**Release** (`.github/workflows/release.yml`, on a `v*.*.*` tag) builds the API and web images for linux/amd64 and linux/arm64, pushes them to GHCR (`ghcr.io/<owner>/arcula-api` and `arcula-web`, tagged with the version, `major.minor` and `latest`), and creates a GitHub release with `compose.yml` and `.env.example` attached. Nothing deploys automatically: each install pulls the images (`docker compose pull && docker compose up -d`; see `docs/SELF-HOSTING.md`). The API container runs `prisma migrate deploy` on start and stops if it fails, so an API never runs against a schema it does not expect.

## API Endpoints

All prefixed `/api`; all require a signed-in user except the `@Public()` routes (`GET /api/health` and the sign-in routes marked public below). `/api/admin/*` and `POST /api/backup/run` are `@AdminOnly()`.

| Method | Path | Controller | Notes |
|--------|------|------------|-------|
| GET | `/api/auth/setup` | auth | Public. `{ needsSetup, signupOpen, emailEnabled }` |
| POST | `/api/auth/setup` | auth | Public. `{ email, password, displayName }` creates the first account as admin and signs it in; 409 once an account exists |
| POST | `/api/auth/signup` | auth | Public. `{ email, password, displayName, inviteToken? }`; needs an invite unless sign-up is open; 409 for an email in use |
| POST | `/api/auth/login` | auth | Public. `{ email, password }` → `{ accessToken, expiresIn, user }` + the `arcula_refresh` cookie; 401 for a wrong email or password, 403 for a disabled account |
| POST | `/api/auth/refresh` | auth | Public. Rotates the refresh cookie and returns a new access token; a bad cookie is cleared (401 `SIGNED_OUT`); a lost race (401 `REFRESH_RACE`), a busy database (503) or a rotation past its 12-second deadline (503 `SERVER_BUSY`) keeps it |
| POST | `/api/auth/logout` | auth | Public. Revokes the session in the cookie and clears it |
| GET | `/api/auth/me` | auth | The signed-in user `{ id, email, role }` |
| POST | `/api/auth/password` | auth | `{ currentPassword, newPassword }`; signs out the other sessions |
| POST | `/api/auth/reset/request` | auth | Public. `{ email }`, `?locale=`; always 204 at once, mails a link only when SMTP is set and the account exists |
| POST | `/api/auth/reset/confirm` | auth | Public. `{ token, password }`; signs out every session |
| GET | `/api/auth/sessions` | auth | The user's signed-in devices, the current one marked |
| DELETE | `/api/auth/sessions` | auth | Signs out every other device; the session of the request's refresh cookie stays (400 without one of the user's) |
| DELETE | `/api/auth/sessions/:id` | auth | Signs out one device; 404 for another user's session |
| GET | `/api/admin/users` | admin | Every user with name, role and disabled state |
| PATCH | `/api/admin/users/:id` | admin | `{ role?, disabled? }`; never the admin's own account; disabling signs the user out |
| DELETE | `/api/admin/users/:id` | admin | Deletes another user and everything they own |
| POST | `/api/admin/users/:id/reset-link` | admin | A one-time reset link (24 h) to pass on by hand |
| GET/POST | `/api/admin/invites` | admin | Pending invites (without their tokens); POST `{ email?, role }` returns the one-time link |
| DELETE | `/api/admin/invites/:id` | admin | |
| GET/PATCH | `/api/admin/settings` | admin | `{ signupMode: INVITE_ONLY \| OPEN }` |
| GET | `/api/ai/status` | ai-status | AI on/off, provider, endpoint host, models, local or not, vision; never the key |
| GET | `/api/transactions` | transactions | `?month=YYYY-MM&type=&categoryId=&status=` |
| POST | `/api/transactions` | transactions | |
| POST | `/api/transactions/copy-month` | transactions | `{ fromMonth, toMonth }` — clones a month's rows as PLANNED standalone copies; skips duplicates and linked investment/goal rows |
| PATCH | `/api/transactions/status` | transactions | Bulk status change `{ items: [{ id, status }] }` (max 500), one request — e.g. paying a card bill. Skips parcelas of a planned purchase when marking PAID; 404 if any id is not the caller's |
| PATCH | `/api/transactions/:id` | transactions | `recurrenceFrequency: null` takes a series row out of its series; `recurrenceEndDate` on a series row only fills periods the series lacks; 400 when marking a planned purchase's parcela PAID |
| DELETE | `/api/transactions/recurring/:recurringGroupId` | transactions | Delete recurring group; 404 when the caller has no row in it |
| DELETE | `/api/transactions/:id` | transactions | |
| GET | `/api/categories` | categories | `?locale=` (the app's language; the web always sends it): seeds starter categories in it when the user has none (else in the `Accept-Language` locale), and renames the categories the app named (system ones, starters with a `starterKey`, i.e. never renamed) into it |
| POST/PATCH/DELETE | `/api/categories[/:id]` | categories | |
| GET/POST/PATCH/DELETE | `/api/budget-groups[/:id]` | budget-groups | |
| PATCH | `/api/budget-groups/:id/categories` | budget-groups | Assign categories |
| PATCH | `/api/budget-groups/:id/investments` | budget-groups | Assign investments |
| PATCH | `/api/budget-groups/:id/funds` | budget-groups | Assign funds |
| GET | `/api/budget-groups/monthly-targets` | budget-groups | `?month=YYYY-MM` — per-month target overrides |
| PATCH | `/api/budget-groups/:id/monthly-target` | budget-groups | Upsert override `{ month, amount }` |
| DELETE | `/api/budget-groups/:id/monthly-target` | budget-groups | `?month=YYYY-MM` — reset month to default |
| GET/POST/PATCH/DELETE | `/api/credit-cards[/:id]` | credit-cards | |
| GET | `/api/credit-cards/statements` | credit-cards | `?month=YYYY-MM` — per card: the statement (fatura) closing that month (cycle after last month's closing day through this month's, due date, total, paid part) and the used limit (every unpaid expense on the card, any date; parcelas of planned purchases reported apart) |
| GET/POST/PATCH/DELETE | `/api/installment-purchases[/:id]` | installments | `isPlanned` marks a purchase the user is only considering |
| POST | `/api/installment-purchases/:id/confirm` | installments | Planned → real; optional `{ firstInstallmentDate, markElapsedAsPaid }` re-anchors the schedule |
| POST | `/api/installment-purchases/:id/reschedule` | installments | `{ firstInstallmentDate?, numInstallments?, totalAmount? }` — rebuilds the unpaid tail, PAID parcelas frozen |
| PATCH | `/api/installment-purchases/:id/transactions` | installments | Bulk-edit parcelas: `{ select?, patch }` |
| POST | `/api/installment-purchases/:id/transactions/bulk-delete` | installments | Bulk-delete parcelas: `{ select? }`; re-derives the purchase's total/length |
| GET/POST/PATCH/DELETE | `/api/investments[/:id]` | investments | POST takes `?locale=` (system category language) |
| GET | `/api/investments/summary` | investments | `?month=YYYY-MM` (CDI projections) |
| POST | `/api/investments/:id/movements` | investments | APORTE/RESGATE/PROVENTO/MARCACAO |
| PATCH/DELETE | `/api/investments/:id/movements/:movementId` | investments | |
| POST | `/api/investments/:id/contributions` | investments | |
| GET/POST/PATCH/DELETE | `/api/funds[/:id]` | funds | |
| GET | `/api/funds/summary` | funds | `?month=YYYY-MM` |
| POST | `/api/funds/:id/contributions` | funds | |
| GET/POST/PATCH/DELETE | `/api/purchase-wishlist[/:id]` | purchase-wishlist | PATCH answers 400 when a purchase-list entry's `price` differs from its current one (it follows the list; the same price passes). POST never sets `purchaseListId` |
| PATCH | `/api/purchase-wishlist/reorder` | purchase-wishlist | `{ orderedIds }` (full global order); 404 if any id is not the caller's |
| POST | `/api/purchase-wishlist/:id/schedule` | purchase-wishlist | `{ transactionId }` links an existing transaction or `{ categoryId }` creates a planned expense; 400 if already scheduled |
| GET/POST | `/api/purchase-lists` | purchase-lists | Newest list first, items by position; each list carries `total`, `boughtTotal`, `wishlistItemId`, `plannedDate` |
| GET/PATCH/DELETE | `/api/purchase-lists/:id` | purchase-lists | A rename re-titles the list's wishlist entry; DELETE cascades to its items and its entry |
| POST | `/api/purchase-lists/:id/items` | purchase-lists | Appends the item; re-prices the wishlist entry. Every item write answers the full updated list |
| PATCH | `/api/purchase-lists/:id/items/reorder` | purchase-lists | `{ orderedIds }`; 404 if any id is not an item of this list |
| PATCH/DELETE | `/api/purchase-lists/:id/items/:itemId` | purchase-lists | 404 when the item is not in this list; re-prices the wishlist entry |
| POST | `/api/purchase-lists/:id/plan` | purchase-lists | `{ plannedDate, category?, tier? }` creates the one wishlist entry for the list (title = name, price = total); 400 if already planned. Move it with the wishlist PATCH of `plannedDate`; deleting the entry unplans the list |
| GET | `/api/allowance` | allowance | `?month=YYYY-MM` (one month) or `?months=a,b,c` (batch, max 24) + `&margin=0..50`. Pay-yourself-first spending allowance |
| GET | `/api/commitments` | commitments | `?from=YYYY-MM&months=1..12` (default 6). Share of each month's expected income already locked into parcelas and recurring bills |
| GET | `/api/summary` | summary | `?month=YYYY-MM` required |
| GET | `/api/summary/trend` | summary | `?months=1..24` (default 6) |
| GET | `/api/insights` | insights | AI. `?month=&locale=` |
| GET | `/api/review` | review | AI. `?month=&locale=` — analysis, predictions, optimizations and watch-outs over the last 6 months |
| GET | `/api/health-score` | health-score | AI. `?month=&locale=` |
| GET | `/api/budget-recommendations` | budget-recommendations | AI. `?month=&locale=` |
| GET | `/api/anomalies` | anomalies | AI. `?month=&locale=` |
| GET | `/api/cashflow-forecast` | cashflow | AI. `?month=&locale=` |
| POST | `/api/chat` | chat | AI assistant (tool-use loop). `{messages, threadId?}`; `?locale=`. Persists the exchange and returns `{answer, threadId, threadTitle}` |
| GET | `/api/chat/threads` | chat | Saved conversations, newest first |
| GET | `/api/chat/threads/:id` | chat | One conversation with its messages |
| PATCH/DELETE | `/api/chat/threads/:id` | chat | Rename / delete a conversation |
| GET/POST | `/api/chat/memories` | chat | What the assistant remembers; POST adds a fact by hand |
| PATCH/DELETE | `/api/chat/memories/:id` | chat | Edit / forget a remembered fact |
| GET | `/api/chat/actions` | chat | Writes the assistant proposed, awaiting approval. `?threadId=` |
| POST | `/api/chat/actions/:id/confirm` | chat | Execute an approved write. **Takes an id and no body** (plus `?locale=`, the language it re-renders the preview and writes in) |
| POST | `/api/chat/actions/:id/reject` | chat | Decline a proposed write |
| POST | `/api/categorize` | categorize | AI category suggestion |
| POST | `/api/receipts/scan` | receipts | AI vision (base64 image; 8mb JSON limit); empty result without a vision model |
| POST | `/api/import/preview` | import | AI CSV/statement column mapping |
| POST | `/api/import/commit` | import | Commit imported rows |
| POST | `/api/backup/run` | backup | Admin only. Writes a snapshot now (never prunes); returns metadata only, or `{ skipped: true }` with no target set |
| GET/PATCH/DELETE | `/api/profile` | profile | DELETE = account deletion: deletes the `users` row, which cascades to everything; 409 for the only admin while other users remain |
| GET | `/api/profile/export` | profile | Export all data as JSON |
| GET | `/api/google-drive` | google-drive | Connection status (`available: false` when the server has no Google client) |
| GET | `/api/google-drive/auth-url` | google-drive | Google consent URL with a state bound to the user |
| POST | `/api/google-drive/connect` | google-drive | `{ code, state }` from Google's redirect; `?locale=` sets the sheet labels' language |
| PATCH | `/api/google-drive` | google-drive | `{ autoSync }` |
| DELETE | `/api/google-drive` | google-drive | Disconnect + revoke; the files stay in Drive |
| POST | `/api/google-drive/sync` | google-drive | Sync changed months now (max 12 per run) → `{ synced, remaining }`; 409 while another sync holds the lock. Also runs every 10 min for users with `autoSync` |
| GET | `/api/health` | health | `@Public()` |

## Common Pitfalls

- **Decimal handling**: Prisma returns `Decimal` objects — always `Number(raw.amount)` in mappers.
- **Date coercion**: Zod uses `z.coerce.date()`; DB uses `@db.Date` (date-only).
- **Date utils TZ mismatch**: `getMonthRange` works in UTC while `toMonthString` is local — prefer querying by month range. When you must bucket date-only values (`@db.Date`, stored at UTC midnight) by month in memory, use `toUtcMonth` from shared-utils, and step them with `addUtcMonths` (clamps the 29th-31st to the end of shorter months); never `toMonthString`, `Date.UTC(y, m + n, d)` or local getters, which push the 1st into the previous month in Brazil's timezone or skip short months.
- **i18n**: adding a key to only one of `en.json`/`pt-BR.json` breaks the other locale silently.
- **Auth guard is global**: use `@Public()` for exceptions and `@AdminOnly()` for admin routes. The role comes from the database through `ActiveUsers`, never from the token; after changing a user's role, disabling or deleting an account, call `activeUsers.forget(userId)` or the old state holds for up to 30 seconds on this process.
- **No RLS — the API is the only wall**: every query on user data filters by `userId`, including `updateMany`, `deleteMany`, counts and raw SQL; every client-sent id of another row goes through `OwnedRefsService` or a `userId`-scoped lookup; every route that takes an id gets a cross-user-access case. Don't add Supabase-style RLS migrations: the API connects as the table owner and the browser never reaches Postgres.
- **The refresh cookie is not for JavaScript**: it is httpOnly and `SameSite=Strict`, and the access token lives only in `lib/auth/session.ts` memory. Never store a token in localStorage, and never call `/api/auth/refresh` outside `refreshSession()` (two refreshes with one cookie look like a stolen token after the grace period).
- **`API_INTERNAL_URL` is baked in at build time**: Next writes the `/api` rewrite during `next build`, so changing it means a new build, not a new container env. The middleware's setup check reads it too.
- **Query invalidation**: mutating transactions → also invalidate `["summary"]` (and any dependent AI cards).
- **Package imports**: workspace names only, never cross-package relative paths.
- **Prisma client generation**: run `pnpm db:generate` after `pnpm install` before building.
- **Agent writes are propose-only**: the chat model can never write. Its `propose_*` tools record a PENDING `ProposedAction`; only `POST /api/chat/actions/:id/confirm` executes, after an atomic PENDING→EXECUTING claim. The model must never supply the summary or preview text — both are rendered server-side from the resolved payload in `application/proposals/action-registry.ts`, which is the only thing making "the user approved exactly this" true. Add new actions to that registry, never as a direct tool. The registry file contains a deliberate literal NUL byte (the separator in `fingerprintOf`), and so does `apps/api/src/modules/transactions/application/commands/copy-month.use-case.ts` (the separator of its duplicate key): the Edit tool refuses these files, and any edit must keep that byte. Read tools live in `application/tools/read-tools.ts` and must stay read-only.
- **Turbo pipeline**: `lint` depends on `^build` — run `pnpm build` before `pnpm lint` after package changes.
- **Port conflicts**: kill stale processes on 3001 (API) and 3000 (web) before `pnpm dev`; a stale web dev server also breaks Playwright runs (it reuses the existing server), and a running API on 3001 keeps the E2E mock API from starting, so every authenticated spec is skipped.
- **AI features off**: AI is off by default and stays off until the admin sets `AI_PROVIDER`; features degrade by design (empty or rule-based results; insights and review 503) — don't "fix" it. Receipt scanning also needs a vision model.
- **Wishlist table name**: `PurchaseWishlistItem` maps to `purchase_wishlist`, not `purchase_wishlist_items`.
- **`InstallmentPurchase.isPlanned` is deliberately NOT `Investment.isPlanned`**: a planned purchase's parcelas are ordinary `PLANNED` transactions and count in the summary, allowance, commitments and every other aggregate exactly like a real one — that's the point, they answer "what happens if I buy this". Don't add an `isPlanned` filter to transaction queries. The only rules are that nothing on a planned purchase is ever `PAID` (the bulk status endpoint skips such parcelas, `PATCH /transactions/:id` returns 400, and the web UI hides mark-paid via `installmentIsPlanned`), and that a purchase with paid parcelas can't go back to planned.
- **Parcela titles are denormalized** as `${title} (n/N)` (`application/installment-children.ts`, which also holds `splitPaid`, `spreadTail`, `renumberPatches`, `retitlePatches` — update, reschedule and bulk-delete all build their child patches from these; whether a change is allowed at all is the purchase entity's call, see ADR 0007). Renaming a purchase or changing its length has to re-title every child — `updateMany` can't do it, so it's a per-row update.
- **Pure math lives next to the use case, not inside `execute`**: recurring copies come from `recurrenceDates` in `transactions/application/recurrence.ts` (create and update share it; a series holds at most `maxCopies` rows including the first, and every copy starts `PLANNED`); the monthly summary aggregates in `summary/application/summary-aggregation.ts`; investment cost basis, return and XIRR cashflows in `investments/application/position-valuation.ts` (`InvestmentMapper.toDomain(raw, now)` takes the valuation date, so map with an arrow, not `records.map(InvestmentMapper.toDomain)`) and the portfolio totals in `portfolio-aggregation.ts`; CSV/statement parsing in `import/application/import-parsing.ts`. Chat's `ActionDeps` is assembled once in `chat.module.ts` behind the `ACTION_DEPS` token.
- **Recurring rows in forms**: a transaction is in a series when it has a `recurringGroupId`; older series rows can lack `recurrenceFrequency`. Edit forms must open such a row as recurring — sending `recurrenceFrequency: null` on save takes it out of its series.
- **Investing and goal deposits write a linked transaction** (`infrastructure/ledger/linked-transactions.service.ts`): a new investment, an APORTE (expense) or RESGATE (income) movement, a goal's opening amount and every contribution each create one transaction in the same Prisma `$transaction`, filed under a per-user system category ("Investimentos"/"Cofrinhos", created on first use in the `?locale=` of the request, found again by any localized name). PROVENTO/MARCACAO write nothing. The link is a Cascade FK on the transaction; edits to the owning row sync it (amount, date, title, PLANNED↔PAID). Nothing was backfilled and nothing retro-creates: a pre-link movement only gains a transaction when an edit changes its type into a cash one. `Transaction.fundId` is a different thing — money *spent from* a goal — so never set it on a deposit. Consumers that already read investments/funds directly must skip these rows (both types — a resgate's income too) or they double count: use `infrastructure/ledger/linked-rows.ts` (`UNLINKED_TRANSACTION_WHERE`, `isLinkedTransaction`, `sumInvestedInRange`, `sumGoalDepositsInRange`) rather than re-deriving the filter — the trend, allowance and copy-month do. The monthly summary keeps the linked rows in its totals on purpose (the balance drops the way the account did), so the health score's savings rate adds `totalInvestments` and the month's goal deposits back to the balance.
- **Backups hold password hashes**: `users` is in every snapshot (so a restore brings the logins back). Keep `BACKUP_ENCRYPTION_KEY` set in examples and docs, and never add sessions, reset links, invites, `proposed_actions` or the Drive tables to `BACKUP_TABLES`.

## Known Technical Debt

- **Most of the E2E suite is not in CI**: CI runs only the Playwright smoke set (`e2e-smoke`); the other specs run locally.
- **Files over 300 lines**: the OVERSIZE list in `scripts/check-file-size.mjs` records the files that predate the size check. Each may not grow past its recorded length; split it and take it off the list.

## Custom Skills

Run with `/skill-name` in Claude Code:

- `/self-review` — Pre-PR review: a convention pass over this file, then what to hunt for beyond it (unnecessary code, nullability, money math, security, tests). It does not repeat this file; keep it that way.
- `/playwright-patterns` — Playwright E2E patterns, fixtures, page objects, and this repo's hard-won selector/locale rules.
