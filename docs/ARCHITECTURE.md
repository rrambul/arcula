# Architecture Documentation

## System Overview

Arcula is a full-stack TypeScript monorepo for managing personal finances: transactions, budgets, credit cards, installment purchases, investments, savings goals (funds), purchase wishlists and lists, a pay-yourself-first spending allowance, and a set of optional AI-assisted features (chat assistant, insights, financial review, receipt scanning, statement import). The product targets the Brazilian market — BRL currency, pt-BR as the default locale — with full en/pt-BR internationalization.

Arcula is the self-hosted, privacy-first fork of Fortuna, a hosted app (see `UPSTREAM.md`). One household runs it on its own server: Postgres, the API and the web app in Docker Compose. Accounts live in the API (an admin plus invited members), and no user data leaves the server unless the admin turns it on: email (SMTP), AI (a local model or Anthropic), off-site backups (S3), Google Drive sync, error reports (Sentry or GlitchTip). The one request on by default asks the Banco Central do Brasil for the public CDI and IPCA rates, with no user data; `MARKET_RATES=off` stops it. The images keep the Prisma CLI's update check and the Next.js telemetry off (`pnpm check:telemetry`), so with `MARKET_RATES=off` the API and web containers make no outside request (Caddy still asks Let's Encrypt for a certificate when it serves a domain over HTTPS; see [`SELF-HOSTING.md`](./SELF-HOSTING.md)).

This document is the deep dive. The day-to-day rules (conventions, commands, pitfalls) live in the root `CLAUDE.md`; the schema detail lives in [`db-schema.md`](./db-schema.md); the reasons behind the main decisions are recorded in [`adr/`](./adr/README.md); installing and running an instance is [`SELF-HOSTING.md`](./SELF-HOSTING.md).

### Technology Stack

One client (the web app, installable as a PWA) talks to one API. The browser only ever calls the web app's own origin; the Next server forwards `/api/*` to the API:

```
┌─────────────────────────────────────────────────────────────┐
│  Caddy: the only published ports (80/443)                    │
│  HTTPS for SITE_ADDRESS; sets the real X-Forwarded-For       │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  Web (Next.js 15 + React 19), port 3000 (not published), PWA │
│  Pages + rewrite /api/* → API_INTERNAL_URL (http://api:3001) │
└─────────────────────────────────────────────────────────────┘
                            ↓ HTTP + Bearer token / refresh cookie
┌─────────────────────────────────────────────────────────────┐
│  Backend (NestJS 11), port 3001 (not published)              │
│  Global prefix /api, built-in auth                           │
│  ├─ AI, only when configured: a local OpenAI-compatible      │
│  │   server (Ollama profile) or Anthropic                    │
│  ├─ BCB SGS API (CDI/IPCA rates)                             │
│  ├─ SMTP, only when configured (password reset links)        │
│  ├─ Google OAuth + Drive/Sheets, only when configured        │
│  └─ Backups: BACKUP_DIR volume and/or an S3-compatible bucket│
└─────────────────────────────────────────────────────────────┘
                            ↓ Prisma ORM
┌─────────────────────────────────────────────────────────────┐
│  Database (PostgreSQL 16, not published)                     │
│  No RLS: the API's userId filters isolate users              │
└─────────────────────────────────────────────────────────────┘
```

### Monorepo Structure

Built with Turborepo and pnpm workspaces:

```
/
├── apps/
│   ├── api/              # NestJS backend (+ admin CLIs in src/cli)
│   └── web/              # Next.js frontend (PWA)
├── packages/
│   ├── database/         # Prisma schema, one baseline migration, client re-export
│   ├── shared-types/     # TypeScript interfaces + enums
│   ├── shared-validators/# Zod schemas
│   └── shared-utils/     # Pure helpers shared by the API and the web
├── scripts/              # CI checks: file size, API module layout
├── compose.yml           # postgres, api, web; profiles https (Caddy) and ollama
├── .env.example
├── turbo.json
└── tsconfig.base.json
```

Shared packages keep types and validation consistent across the stack. All packages are referenced via workspace protocol (`@arcula/*`), never by relative path.

## Backend Architecture

The backend follows **Domain-Driven Design (DDD)** with **Clean Architecture** principles. CRUD modules are organized into four layers; read-only and AI-backed modules intentionally skip the domain layer (see Module Registry). `pnpm check:layout` checks the module shapes and `pnpm depcruise` the import directions.

### Four-Layer Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  Presentation Layer                                          │
│  - REST Controllers                                          │
│  - Zod validation pipes                                      │
│  - HTTP request/response handling                            │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  Application Layer                                           │
│  - Commands (write operations)                               │
│  - Queries (read operations)                                 │
│  - DAO interfaces (cross-table read models)                  │
│  - Pure math next to the use cases (aggregation, valuation)  │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  Domain Layer                                                │
│  - Entities                                                  │
│  - Repository interfaces + Symbol tokens                     │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  Infrastructure Layer                                        │
│  - Prisma repository and DAO implementations                 │
│  - Mappers (Prisma ↔ Domain)                                │
│  - External services (BCB rates, Google APIs, SMTP, argon2)  │
└─────────────────────────────────────────────────────────────┘
```

### Module Structure

Full-DDD modules under `apps/api/src/modules/` follow this structure:

```
module-name/
├── domain/
│   ├── entities/
│   │   └── module-name.entity.ts        # Domain entity class
│   └── repositories/
│       └── module-name.repository.interface.ts  # Repository contract + Symbol
├── application/
│   ├── commands/                         # create/update/delete use cases
│   ├── queries/                          # list/summary use cases
│   └── daos/                             # <name>.dao.interface.ts (read side, optional)
├── infrastructure/
│   ├── repositories/
│   │   └── prisma-module-name.repository.ts  # Prisma implementation
│   ├── daos/                             # prisma-<name>.dao.ts (optional)
│   └── mappers/
│       └── module-name.mapper.ts         # Prisma ↔ Domain conversion
├── presentation/
│   └── controllers/
│       └── module-name.controller.ts     # REST endpoints
└── module-name.module.ts                 # NestJS module wiring
```

### Layer Responsibilities

#### Domain Layer

**Entities**: immutable domain objects (`private readonly props`, getters, `toPlain()`).

```typescript
export class TransactionEntity {
  private readonly props: TransactionProps;

  constructor(props: TransactionProps) {
    this.props = props;
  }

  get id(): string { return this.props.id; }
  get amount(): number { return this.props.amount; }
  // ... other getters

  toPlain(): Transaction {
    return { ...this.props };
  }
}
```

**Repository interfaces** define data-access contracts without implementation details, bound by a `Symbol` token:

```typescript
export const TRANSACTION_REPOSITORY = Symbol("ITransactionRepository");
// In the module: { provide: TRANSACTION_REPOSITORY, useClass: PrismaTransactionRepository }
```

Rows another module owns come through that module's exported token (installments exports `INSTALLMENT_PURCHASE_REPOSITORY` and `INSTALLMENT_TRANSACTION_REPOSITORY` for transactions; categories exports `CATEGORY_REPOSITORY` for categorize, receipts and import).

#### Application Layer

**Commands** modify state; **queries** read it. Use cases inject repository/DAO interfaces and never `PrismaService`:

```typescript
@Injectable()
export class CreateTransactionUseCase {
  constructor(
    @Inject(TRANSACTION_REPOSITORY)
    private readonly repository: ITransactionRepository,
  ) {}
  // execute(...) validates references, writes through the repository, returns toPlain()
}
```

Pure math lives in files next to the use cases rather than inside `execute`: recurring copies in `transactions/application/recurrence.ts`, the monthly summary in `summary/application/summary-aggregation.ts`, investment cost basis/return/XIRR in `investments/application/position-valuation.ts` and portfolio totals in `portfolio-aggregation.ts`, CSV/statement parsing in `import/application/import-parsing.ts`, parcela titles and repricing in `installments/application/installment-children.ts`.

#### Infrastructure Layer

**Prisma repositories** implement the repository interfaces. They take `PrismaUnitOfWork` (never `PrismaService`) and query through `this.uow.client`.

**Mappers** convert Prisma records to domain entities, including `Decimal` → `number`:

```typescript
export const TransactionMapper = {
  toDomain: (raw: PrismaTransaction): TransactionEntity =>
    new TransactionEntity({
      id: raw.id,
      amount: Number(raw.amount), // Convert Decimal to number
      date: raw.date,
      // ... other fields
    }),
};
```

#### Presentation Layer

**Controllers** validate input with `ZodValidationPipe`, read the user with `@CurrentUserId()`, and call one use case:

```typescript
@Controller("transactions")
export class TransactionController {
  @Post()
  async create(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(createTransactionSchema)) body: CreateTransactionInput,
  ) {
    return this.createUseCase.execute({ ...body, userId });
  }
}
```

### Unit of Work and DAOs

**Unit of work** (`src/infrastructure/unit-of-work/`). Use cases that write through several repositories make the writes atomic with `IUnitOfWork` (`UNIT_OF_WORK` token). `PrismaUnitOfWork.run()` opens one interactive Prisma transaction (15 s timeout) and keeps its client in AsyncLocalStorage, so repositories querying through `uow.client` join it without a transaction parameter in their signatures. A nested `run` joins the outer one. Inside a repository, `uow.transaction(db => ...)` replaces `prisma.$transaction(async ...)` and `uow.batch(db => [...])` replaces `prisma.$transaction([...])`; both join an open unit of work.

Rewriting many rows with a different value each is one repository call, never a loop of updates in the use case. `IInstallmentTransactionRepository.updateEach` sends one `UPDATE ... FROM (VALUES ...)` built with `Prisma.sql` (renaming a 48-parcela purchase is 1 query, not 48). Raw SQL bypasses Prisma's `@updatedAt`, so it sets `updated_at` itself.

**DAOs (read side).** Reads that aggregate over tables no single repository owns, or need a row shaped for one query, go through a DAO in the module that needs them: `I<Name>Dao` + `<NAME>_DAO` in `application/daos/`, `Prisma<Name>Dao` in `infrastructure/daos/`. A repository speaks the domain's language and owns the writes; a DAO speaks the database's language and only reads — one per use case or aggregate, plain read-model rows with Decimals already converted, no entities, no write methods. The Prisma DAO takes `PrismaUnitOfWork` like a repository, so its reads join an open unit of work. Current DAOs: `MONTHLY_SUMMARY_DAO`, `TREND_SUMMARY_DAO` (summary), `MONTHLY_ALLOWANCE_DAO`, `INCOME_COMMITMENT_DAO`, `FINANCIAL_REVIEW_DAO`, `HEALTH_SCORE_DAO`, `ANOMALY_DAO`, `IMPORT_PREVIEW_DAO`, `FUND_SUMMARY_DAO`, `DRIVE_SHEET_DAO`, `CHAT_READ_DAO`, `PROPOSAL_LOOKUP_DAO`.

The only direct `PrismaService` readers in `modules/` are the backup snapshot and the profile export: both dump whole tables. In `infrastructure/`, the guard's `ActiveUsers` reads it too.

### Linked Ledger Transactions

Investing and goal deposits write a matching transaction so the month's cash flow shows them (`src/infrastructure/ledger/`, `LedgerModule`):

- `LinkedTransactionsService` creates one transaction for a new investment (opening amount, EXPENSE), an APORTE (EXPENSE) or RESGATE (RECEIVABLE) movement, a goal's opening amount and every goal contribution, in the same database transaction as the owning row. PROVENTO and MARCACAO write nothing. The transaction is PLANNED while the owning row is planned, PAID/RECEIVED otherwise.
- The rows are filed under a per-user system category ("Investimentos"/"Cofrinhos", names in shared-utils `system-category.ts`), created on first use in the request's locale and found again by any localized name.
- The link is a Cascade FK on the transaction (`investmentId`, `investmentMovementId`, `fundContributionId`); edits to the owning row sync amount, date, title and status. Nothing was backfilled: rows created before the link have no transaction.
- `linked-rows.ts` holds the shared read helpers (`UNLINKED_TRANSACTION_WHERE`, `isLinkedTransaction`, `sumInvestedInRange`, `sumGoalDepositsInRange`). Consumers that read investments/funds directly (trend, allowance, copy-month) skip the linked rows to avoid double counting; the monthly summary keeps them in its totals on purpose.

### Reference Ownership and User Isolation

The database has no row-level security, so the API is the only wall between the users of one install. Every repository and DAO query filters by `userId`. `OwnedRefsService` (`src/infrastructure/ownership/`) proves that every id a client sends (categoryId, creditCardId, fundId, …) belongs to the caller before a write stores it; it queries through `PrismaUnitOfWork`, so the check joins an open unit of work. A foreign or unknown id answers 404, the same as a missing one; a null id is a no-op. `test/integration/cross-user-access.int-spec.ts` checks every route that takes an id.

### HTTP Middleware Stack

`app.setup.ts` applies the global middleware (kept out of `main.ts` so integration tests can exercise it without booting Prisma/Sentry):

- `trust proxy` set to `TRUST_PROXY_HOPS` (compose sets 1: Caddy writes the client's address into `X-Forwarded-For`, replacing any the client sent, and the web container passes it on unchanged), so `req.ip` is the real client. A published web port would let clients pick their own address, so compose publishes only Caddy
- JSON bodies only, limit raised to 8 MB (receipt scans post a base64-encoded image). No form-encoded parser: a plain HTML form on another site cannot post to the API
- `cookie-parser` (the refresh token arrives in an httpOnly cookie)
- `compression()`
- `helmet()` security headers
- No CORS: the browser calls the API through the web app's own origin. The auth routes also refuse requests another site started (`SameOriginGuard`, on `Sec-Fetch-Site`)
- Global `/api` route prefix

Cross-cutting infrastructure registered in `app.module.ts` and its infrastructure modules:

- **Sentry** (`@sentry/nestjs` + `@sentry/profiling-node`) via `SentryModule.forRoot()`; `instrument.ts` is imported first in `main.ts`; off unless `SENTRY_DSN` is set (a Sentry or GlitchTip DSN)
- **Auth** via a global `JwtAuthGuard` (`APP_GUARD` in `AuthModule`; see Authentication System)
- **Rate limiting** via a global `UserThrottlerGuard` (`APP_GUARD`): 10 req/s ("short") and 100 req/min ("medium"), keyed by a SHA-256 of the bearer token once the auth guard accepted it, and by IP otherwise, so a login attempt or a made-up token always counts against its address. The routes that check a password or a token allow 5 a minute per address; expensive AI endpoints tighten it with `@Throttle` too.
- **Structured logging** via `nestjs-pino` with a request-id middleware (`LoggingModule`), which also registers the global `AllExceptionsFilter` (`APP_FILTER`)
- **Scheduling** via `ScheduleModule.forRoot()` (see Scheduled Jobs)

### Scheduled Jobs

All jobs are `@Cron` methods in the API process:

| Schedule | Job | Purpose |
|---|---|---|
| `17 4 * * *` (daily, 04:17 UTC) | `PurgeExpiredTokensUseCase` | Deletes refresh tokens, reset links and invites that died more than 7 days ago. |
| `0 5 * * *` (daily, 05:00 UTC) | `BackupService` | Database snapshot to `BACKUP_DIR` and/or an S3-compatible bucket, AES-256-GCM encrypted when `BACKUP_ENCRYPTION_KEY` is set, pruned to `BACKUP_RETENTION`. See [`BACKUP.md`](./BACKUP.md). |
| `*/10 * * * *` | `AutoSyncDriveUseCase` | Syncs changed months to Google Drive for users with `autoSync`, least recently synced first. See [`GOOGLE-DRIVE-SYNC.md`](./GOOGLE-DRIVE-SYNC.md). |
| `7 * * * *` (hourly) | `ProposalService` | Expires stale chat proposals and fails ones stuck in EXECUTING. |

### Authentication System

Auth is built into the API. Shared pieces live in `src/infrastructure/auth/`; the accounts module is `src/modules/auth/`.

**Configuration** (`AuthConfig`): `AUTH_SECRET` (at least 32 bytes — the RFC 7518 floor for HS256 — or the API refuses to start) and `APP_URL` (the origin people open the app at; links in invites and reset emails use it, and `https://` turns on Secure cookies).

**Tokens**: an access token is an HS256 JWT (`AccessTokens`) that lives 15 minutes, with the user id as `sub` and issuer and audience `arcula`; verification pins all three and the algorithm. A refresh token is 32 random bytes that live 30 days in the `arcula_refresh` cookie (httpOnly, `SameSite=Strict`, path `/`, Secure with an https `APP_URL`); the database stores only its SHA-256 (`refresh_tokens`), so a leaked table holds no usable token. Every token rotated from one sign-in shares a `familyId`.

**Global guard**: `JwtAuthGuard` is bound via `APP_GUARD` inside `AuthModule`. All endpoints require a token by default; `@Public()` marks exceptions (the health check and the sign-in routes), `@AdminOnly()` marks admin routes (members get 403), and `@CurrentUserId()` reads the user id. After the signature check the guard asks `ActiveUsers` for the user's role and `tokensValidAfter` cut-off: a database read behind a 30-second, 5,000-entry cache. A deleted or disabled account is refused even with a valid token, a token issued before the cut-off is refused, and a role change applies at once; the admin actions and account deletion call `ActiveUsers.forget(userId)` so this process forgets the cached state immediately.

**Sessions** (`modules/auth`):

- **Setup**: while the install has no user, `GET /api/auth/setup` answers `needsSetup: true` and the web app opens `/setup`. `POST /api/auth/setup` creates the first account as ADMIN under a `pg_advisory_xact_lock`, so two setups racing make exactly one admin; later calls answer 409.
- **Sign-up**: needs a one-time invite (7 days, optionally locked to an email, carrying a role) unless the admin set the sign-up mode to OPEN (`instance_settings`). The invite is consumed in the same unit of work that creates the user, so a failed sign-up leaves it valid.
- **Login**: argon2id (`@node-rs/argon2`, library defaults: 19 MiB, 2 passes — light enough for a Raspberry Pi). An unknown email still verifies a dummy hash, so timing doesn't reveal which emails have accounts, and both failures share one message. A disabled account is told so only after the right password.
- **Refresh**: `POST /api/auth/refresh` revokes the cookie's token and issues the next one in its family. A revoked token used again more than 10 seconds later means two parties hold it: the whole family is revoked and both must sign in again. Within the 10 seconds (two tabs, a retry) the request gets `RefreshRaceException` and the controller leaves the cookie alone. The revoke is a conditional update, so of two requests with the same token only one rotates it.
- **Password reset**: a one-time link token, stored hashed. With `SMTP_URL` set, `POST /api/auth/reset/request` mails a 1-hour link; it answers 204 at once and does the lookup in the background, so neither answer nor timing reveals an account. Without SMTP, an admin makes a 24-hour link in Settings → Users, and the `reset-password` CLI prints one when nobody can sign in. A reset signs out every session; a password change signs out the others. Both also move `users.tokens_valid_after` to now, so every access token issued before it stops working at once instead of in up to 15 minutes (the current tab refreshes once).
- **Devices**: `GET /api/auth/sessions` lists the user's token families (user agent, last use, current one marked); `DELETE /api/auth/sessions/:id` signs one out, and `DELETE /api/auth/sessions` signs out all but the one of the request's refresh cookie. An access token carries no session id, so this also moves `tokens_valid_after`: the device signed out loses access now, and the user's other devices refresh once.
- **Admin** (`/api/admin/*`): list users, change a role or disable an account (never your own; disabling revokes every session), delete a user, make a reset link, manage invites, and set the sign-up mode.

**Profiles**: setup and sign-up create the `profiles` row in the same write as the `users` row. Default categories are **not** created there: `SeedDefaultCategoriesUseCase` seeds them lazily the first time `GET /api/categories` runs for a user with no categories, in the request's locale (`?locale=`, else `Accept-Language`; 13 starter categories: 8 expense + 5 receivable, in English or Portuguese), each with its `starter_key`. With `?locale=`, the same request renames the categories the app named into that language: the ledger's system categories (found by name, never renamed) and the starters whose `starter_key` is still set (a rename clears it). It is written, not only shown, so summaries, the assistant and exports read the same names (`modules/categories/application/category-names.ts`).

**Account deletion** (`DeleteAccountUseCase`, used by the user's own "delete my account" and by the admin's delete): refuses the only admin while other users remain (409), gives the Google Drive access back (best effort), then deletes the `users` row inside a unit of work that holds the administration advisory lock and repeats the last-admin check, so two admins deleting themselves at once can't both pass it. The cascade removes the profile, every row the user owns and every session in one statement, so no deletion is ever left half-done. Then it calls `ActiveUsers.forget`.

### Module Registry

28 modules, all imported in `app.module.ts`.

Full DDD (domain + application + infrastructure + presentation):

| Module | Purpose |
|--------|---------|
| `auth` | Users, sessions, password resets, invites and the sign-up mode; `/api/auth/*` and `/api/admin/*` |
| `categories` | Expense/receivable categories; lazy locale-aware default seeding; budget-group linking |
| `transactions` | Core financial records: expenses, receivables, recurring series, tags, card/goal links, bulk status changes |
| `credit-cards` | Cards with limit, brand, closing/due days, color/icon |
| `installments` | Installment purchases (real or planned); generates parcelas; confirm, reschedule, bulk edit/delete of parcelas |
| `investments` | Portfolio with movements (aporte/resgate/provento/marcação), benchmarks, CDI/IPCA projections; writes linked transactions |
| `funds` | Savings goals ("Cofrinhos" in the UI) with targets, deadlines, contributions; writes linked transactions |
| `purchase-wishlist` | Prioritized wishlist (term + tier), drag-reorder positions, goal link, scheduling as a transaction |
| `purchase-lists` | Named lists of things to buy together; each plannable into one month as a wishlist entry priced at the list total |
| `budget-groups` | Budget groups with a default and per-month targets, sourced from categories, investments, or goal deposits |
| `google-drive` | Google OAuth connection and one-way sync of each month's transactions to a spreadsheet |
| `chat` | AI assistant: threads, messages, memories and proposed actions each have an entity and repository; reads via `CHAT_READ_DAO` |

Application + presentation only (read-only or AI-backed; skipping the domain layer is by design). Their reads go through DAOs, another module's exported repository token, or `SummaryModule`:

| Module | Purpose | AI role |
|--------|---------|---------|
| `summary` | Monthly summary + multi-month trend aggregation (exported to the AI modules) | — |
| `allowance` | Pay-yourself-first spending allowance for one month or a batch of months | — |
| `commitments` | Share of each upcoming month's income locked into parcelas and recurring bills | — |
| `profile` | Profile settings, data export, account deletion (`PROFILE_REPOSITORY` + `AUTH_USERS` port over the `users` row) | — |
| `health` | Public health check (`@Public()`) | — |
| `ai-status` | `GET /api/ai/status`: what the admin configured, never the key (presentation only) | — |
| `backup` | Daily snapshot + admin-only `POST /api/backup/run` (flat module: service, storage targets, controller, restore core) | — |
| `categorize` | Suggest a category for a transaction title | fast |
| `anomalies` | Detect unusual spending (rule-based candidates, AI explanation) | fast |
| `insights` | Narrative spending insights | smart |
| `review` | Six-month financial review: analysis, predictions, optimizations, watchouts (`GET /api/review`) | smart |
| `cashflow` | Cash-flow forecast | smart |
| `budget-recommendations` | Suggested budget targets | smart |
| `health-score` | Financial health score + explanation | smart |
| `import` | CSV/statement import: column mapping (smart) + bulk row categorization (fast) | smart + fast |
| `receipts` | Extract merchant/amount/date/category from a receipt photo | vision |

### Admin Commands

`apps/api/src/cli/` holds three commands, compiled to `dist/cli/` and run inside the API container (`docker compose exec api node dist/cli/<name>.js`). Each has a thin entry point and a tested `*-command.ts` core:

- `reset-password.js <email>` — prints a one-time reset link, for when nobody can sign in.
- `backup-now.js` — writes a snapshot to every target now (never prunes).
- `restore-backup.js <file>` — loads a snapshot into an empty install (see [`BACKUP.md`](./BACKUP.md)).

## AI Integration

AI lives behind a provider-neutral abstraction in `apps/api/src/infrastructure/ai/`. Feature code depends only on the `IAiProvider` interface and the `AI_PROVIDER` symbol — never on a vendor SDK or a hardcoded model ID. AI is **off by default**: an install sends nothing anywhere until the admin sets `AI_PROVIDER`.

### Provider Interface

```typescript
export type AiModelRole = "fast" | "smart" | "vision";

export interface IAiProvider {
  isEnabled(): boolean;                       // the admin turned AI on and it is configured
  info(): AiProviderInfo;                     // provider, endpoint host, local?, models, vision?
  complete(options): Promise<AiCompletionResult>;          // single-shot
  completeWithTools(options): Promise<AiCompletionResult>; // agentic tool loop
  completeWithImage(options): Promise<AiCompletionResult>; // vision
}

export const AI_PROVIDER = Symbol("IAiProvider");
```

Callers request a **role**, not a model. The adapter resolves roles to concrete model IDs from config. Shared helpers: `languageName(locale)` (`infrastructure/i18n/locale.ts`) sets the answer language, and `parseModelJson` (`infrastructure/ai/model-json.ts`) parses a JSON answer, stripping code fences and returning `null` when it can't.

### Settings (`ai-settings.ts`)

`readAiSettings` reads the environment:

- `AI_PROVIDER=anthropic` needs `ANTHROPIC_API_KEY` (or `AI_API_KEY`). Models default to `ANTHROPIC_DEFAULT_MODELS` (`fast` → `claude-haiku-5-5`, `smart` and `vision` → `claude-sonnet-5-5`), each overridable via `AI_MODEL_FAST` / `AI_MODEL_SMART` / `AI_MODEL_VISION`.
- `AI_PROVIDER=openai-compatible` needs `AI_BASE_URL` (the API root, such as `http://ollama:11434/v1`) and `AI_MODEL` (or one `AI_MODEL_<ROLE>` per role for fast and smart). `AI_API_KEY` is sent when set. Vision is on only with `AI_MODEL_VISION`, since most local models can't read images.
- Anything else, or a provider missing what it needs, means AI off.

`describeAi` turns the settings into `AiProviderInfo`. `isLocalHost` decides whether the endpoint is on this machine or the household network (localhost, private IPv4/IPv6 ranges, a compose service name such as `ollama`, `*.local`, `*.lan`, `*.internal`), so the app can say whether data leaves it. `GET /api/ai/status` returns this info, never the key; the web app shows it in Settings and, the first time a user meets AI, in a one-time data notice that names the provider and host.

### Adapters

`ai.module.ts` binds the chosen adapter behind `AI_BACKEND`:

- `AnthropicAiProvider` uses `@anthropic-ai/sdk`. System prompts get an ephemeral `cache_control` breakpoint by default (`cacheSystem`), so stable prompts are prompt-cached server-side.
- `OpenAiCompatibleAiProvider` speaks the Chat Completions API with plain `fetch` (no SDK) to any compatible server: Ollama, LM Studio, vLLM, llama.cpp, OpenRouter. One request may take up to 5 minutes (local models on modest hardware are slow). Tool calls map to `tools`/`tool_calls`; images go as data URLs.
- With AI off, `isEnabled()` returns false and every provider method throws `ServiceUnavailableException` (503). Most features check `isEnabled()` first and return an empty or rule-based result instead (categorize, receipts, chat, anomalies, cashflow, budget recommendations, health score, import); insights and review call the provider directly, so they answer 503. Receipts also need `info().vision`.
- `completeWithTools` runs the tool-use loop (default cap: 6 iterations), accumulating token usage across turns; tool executor errors are returned to the model as tool results rather than thrown.

Swapping vendors means writing one new adapter and choosing it in `AiModule`. `pnpm depcruise` fails if a vendor SDK is imported outside `infrastructure/ai/`.

### Caching Decorator

`AiModule` binds `AI_PROVIDER` to `CachingAiProvider`, which wraps the chosen adapter and memoizes single-shot `complete()` calls by a hash of the full request (role + system + messages). A cache hit means the inputs are byte-identical — the underlying financial data hasn't changed — so the stored result is returned with zero token usage. TTL 6 h, max 500 entries (oldest evicted). Chat (tool use) and vision requests always pass through uncached.

### Chat Assistant

`POST /api/chat` (`AnswerChatUseCase`, `smart` role) persists each exchange in a `ChatThread` (auto-titled from the first question) and returns `{ answer, threadId, threadTitle, pendingActions }`.

- **Read tools** (`application/tools/read-tools.ts`, read-only): `get_monthly_summary`, `query_transactions` (month range and filters, 20 rows by default, 50 max), `list_categories`, `query_wishlist`.
- **Propose-only writes** (`application/proposals/action-registry.ts`): one `propose_<kind>` tool per registered action — `create_transaction`, `update_transaction`, `delete_transaction`, `create_category`, `create_wishlist_item`, `create_goal`, `remember_fact`. A tool call only records a PENDING `ProposedAction` with the validated, id-resolved payload; the summary and preview shown to the user are rendered server-side from that payload, never by the model. `POST /api/chat/actions/:id/confirm` (id only, no body) atomically claims PENDING → EXECUTING and runs it; a proposal expires after 30 minutes. The registry file contains a deliberate NUL byte (the separator in `fingerprintOf`), as does `transactions/application/commands/copy-month.use-case.ts` (the separator of its duplicate key).
- **Memories**: after each answer, `ExtractAssistantMemoriesUseCase` (`fast` role) saves up to 3 durable facts per turn, capped at 40 per user (oldest pruned). Users can list, add, edit and delete them at `/api/chat/memories`. Remembered facts are injected into the system prompt.
- The system prompt pins today's date, BRL formatting, and the response language from `?locale=`.
- With a local model, the chat works best with a model that supports tool calls.

## Frontend Architecture (Web)

The web app uses Next.js 15 with the App Router and React 19, organized into feature modules. It is a PWA: a generated manifest (`app/manifest.ts`, with shortcuts), a versioned service worker served by a route (`app/sw.js/route.ts`), generated icons (`app/pwa-icon/[size]`, `app/apple-icon.tsx`), and an `/offline` fallback page.

### One Origin

The browser never calls the API directly. `next.config.ts` rewrites `/api/:path*` to `${API_INTERNAL_URL}/api/:path*` (`lib/auth/api-origin.ts`; default `http://localhost:3001`, and the web Docker image is built with `http://api:3001`). So the refresh cookie is first-party, no CORS is involved, and the API needs no published port. Next writes the rewrite at build time: changing `API_INTERNAL_URL` needs a new build (`turbo.json` passes it to the build).

### Route Organization

```
app/
├── (auth)/                    # Pages for signed-out visitors
│   ├── login/  signup/ (?invite=)  setup/ (first account)
│   ├── invite/[token]/  (redirects to /signup?invite=)
│   ├── forgot-password/  update-password/ (?token=, reachable either way)
├── (dashboard)/               # Signed-in routes with sidebar
│   ├── page.tsx               # Dashboard home
│   ├── chat/          review/        projection/
│   ├── transactions/  import/        credit-cards/  installments/
│   ├── budget-groups/ funds/         investments/   purchase-wishlist/  purchase-lists/[id]
│   ├── categories/    settings/ (+ users/, google-drive/callback/)  learn/  changelog/
├── onboarding/                # Post-signup wizard
├── offline/                   # PWA offline fallback
├── sw.js/route.ts             # Service worker
├── pwa-icon/[size]/  apple-icon.tsx  icon.svg
├── manifest.ts  robots.ts (disallow all)
└── layout.tsx  not-found.tsx  global-error.tsx
```

Route groups `(auth)` and `(dashboard)` organize pages without affecting URL structure. The sidebar (`components/layout/sidebar.tsx`) groups the dashboard pages as Overview (dashboard, assistant, review, projection), Money (transactions, import, credit cards, installments), Plan (budgets, goals, investments, wishlist, purchase lists) and Setup (categories). There are no public pages besides the sign-in pages: no landing page, no legal pages, and `robots.ts` asks every crawler to stay out.

**Middleware** (`src/middleware.ts`, rules in `lib/auth/route-guard.ts`): PWA and brand assets, `robots.txt` and `/offline` always pass, and `/api` is not matched (the API checks its own auth). The middleware only looks at whether the `arcula_refresh` cookie is present — it has no database and doesn't verify it. With the cookie, the signed-out pages and `/setup` redirect to `/`. Without it, a visitor goes to `/login`, or to `/setup` while the install has no account (the middleware asks `GET /api/auth/setup` and keeps a "setup done" answer for a minute). `/update-password` is reachable either way, since a reset link may open in a signed-in browser. A cookie that no longer works is cleared by the first refresh, and the next navigation lands on `/login`.

### Session (`src/lib/auth/`)

- `session.ts` keeps the access token in module memory only; JavaScript never sees the refresh token. A page load calls `refreshSession()` to trade the cookie for an access token, and `getAccessToken()` refreshes again shortly before it expires. Refreshes are single-flight per tab and serialized across tabs with a Web Lock, because each refresh rotates the cookie and two tabs sending the same one at once would be refused as a replay. A sign-out reaches the other tabs through a `BroadcastChannel`.
- `auth-api.ts` calls the `/api/auth/*` routes (status, setup, sign-up, sign-in, sign-out, reset request/confirm, change password). `useAuthUser()` and `useAuthStatus()` read the user and the instance status.
- On sign-out, and whenever the session ends (expiry, another tab), `SessionCleanupProvider` calls `clearLocalUserData`: the React Query cache, the per-user localStorage entries (`arcula:ai:`, `arcula:user:`) and the service worker's data cache (`lib/pwa/data-cache.ts`). The data cache is also cleared before a sign-in, so the next person on a shared browser never reads the last one's numbers offline.

### Feature Module Structure

Each feature under `src/features/` follows this pattern:

```
feature-name/
├── api/
│   └── use-feature-name.ts   # React Query hooks
├── components/               # one component per file: <feature>-<part>.tsx
├── lib/                      # pure helpers with colocated unit tests
└── index.ts                  # Barrel exports
```

The page-level list component holds state, data hooks and layout; cards, rows, filter bars and empty states are their own files, and a dialog that owns a mutation is its own component taking `{ target, onClose }` (`features/installments/` is the reference shape).

Features (29): `admin` (Users page: users, invites, sign-up mode), `ai-status` (AI data notice, Settings AI section), `allowance`, `anomalies`, `budget-groups`, `budget-recommendations`, `cashflow`, `categories`, `changelog`, `chat`, `commitments`, `credit-cards`, `feedback` (a link to GitHub issues; no feedback server), `funds`, `google-drive`, `guides` (help dialogs, `?guide=` deep links, `/learn` hub, coachmark tours), `health-score`, `import`, `insights`, `installments`, `investments`, `notifications`, `onboarding`, `profile` (Settings, incl. signed-in devices), `projection` (client-side savings projection from the trend, goals and wishlist; no API of its own), `purchase-lists`, `purchase-wishlist`, `review`, `transactions`.

**API layer**: React Query hooks for server state.

```typescript
export function useTransactions(filters: Filters) {
  return useQuery({
    queryKey: ["transactions", filters],
    queryFn: () => apiClient.get<Transaction[]>(`/transactions?${qs}`),
  });
}

export function useCreateTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateTransactionInput) =>
      apiClient.post<Transaction>("/transactions", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["summary"] });
    },
  });
}
```

Query keys follow the pattern `["entity-name", filters]`. Mutations invalidate related queries on success. Interactive components use the `"use client"` directive.

**Mutation errors**: the `QueryProvider` (`components/providers/query-provider.tsx`) installs a `MutationCache.onError` that toasts every failed mutation, so hooks don't add their own `toast.error`; a mutation that shows a more specific message sets `meta: { suppressErrorToast: true }`. Queries default to a 5-minute `staleTime` and 2 retries.

**Offline**: queries use `networkMode: "offlineFirst"`, so offline they still send the request and the service worker answers with the last data it kept (read-only offline reading). Mutations use `networkMode: "always"`: offline they fail at once, and writes are never queued.

### PWA

`lib/pwa/service-worker-source.ts` generates the worker; `app/sw.js/route.ts` serves it with the app version in its cache names and `Cache-Control: no-cache`. Each release therefore installs a new worker, which waits until the user accepts the update prompt (`lib/pwa/use-service-worker.ts`, `components/pwa/update-prompt.tsx`). Strategy: `/_next/static/*` cache first (names change with content); `GET /api/*` (not `/api/auth`) network first with the last answer kept for offline reading; pages and their RSC payloads network first with the last copy kept, and the offline page when nothing is kept. `components/pwa/` also holds the install banner, the iOS "add to home screen" hint and the offline banner.

### Internationalization

The app is fully bilingual via **next-intl** without locale URL prefixes:

- Locales: `en` and `pt-BR`; default is `pt-BR` (Brazil-first — visitors with no preference get Portuguese).
- Locale resolution (`src/i18n/request.ts`): `locale` cookie first, then `Accept-Language` negotiation, then the default.
- Message catalogs live in `apps/web/messages/en.json` and `pt-BR.json`. Every user-facing string must exist in **both** files; `src/lib/messages-parity.test.ts` fails otherwise.
- User-facing AI endpoints receive `?locale=` and answer in that language; default categories, the ledger's system categories and reset emails are also created in the request's locale.

### State Management

**Server state**: TanStack React Query v5 handles all server data fetching, caching, and synchronization. Server data never goes into a store.

**Shared client state** lives in small zustand stores in `apps/web/src/lib/stores/`:
- `month-store.ts`: the selected month (`useSelectedMonth`, `useSetMonth`), shared by every month-scoped page through the prop-less `MonthSelector`, in memory only.
- `ui-store.ts`: the app-wide new-transaction dialog (`openNewTransaction(type?)`, `NewTransactionDialog` mounted in the dashboard layout, closed on route change) and the "Generate all" command on the AI Review page (`requestMonthlyReview()`) that every on-demand AI card listens to.
- `persisted-store.ts`: `createPersistedValue` + `usePersistedValue` for per-browser preferences in localStorage (allowance margin/pace end day/breakdown, installment view, guide nudges, seen guides/tours, changelog badge, notifications). Each keeps the key and string format of the hook it replaced. The first mount loads all of them at once, so `hydrated` on one store means every store is loaded.

**Page state**:
- `useDialogState<{ create: undefined; edit: X; … }>()` (`lib/use-dialog-state.ts`) holds a page's dialogs: one open at a time, with per-kind `onOpenChange`/`onClose` handlers so a dialog whose request finishes late can't close the one opened since. Delete confirmations render the shared `ConfirmDeleteDialog`.
- `usePatchState({...})` (`lib/use-patch-state.ts`) groups related independent fields (tab, sort, view, search).
- Fields with rules between them use a `useReducer` whose reducer is a pure, tested function in the feature's `lib/` (`transaction-view.ts`, `import-wizard.ts`, `chat-conversation.ts`; the chat reducer itself lives in shared-utils).
- Callbacks scoped to one page go in a feature-local React context (e.g. `WishlistActionsProvider`).
- `usePersistedAi` (`lib/use-persisted-ai.ts`) keeps the last on-demand AI result per user, feature, month and locale in localStorage; it never regenerates on load, only when the user asks. Sign-out wipes these entries (`clearLocalUserData`).

**Form state**: React Hook Form with `zodResolver`; auth/password forms share their schemas and the `authErrorKey` error helper in `lib/auth-forms.ts`.

### API Client

`lib/api-client.ts` is a typed fetch wrapper that calls `/api<path>` on the same origin, attaches the access token from `lib/auth/session.ts`, and on a 401 refreshes once and retries (the token can expire between the check and the server, say after a laptop sleeps); a second 401 means the session really ended. It normalizes errors into an `ApiError` carrying the message, HTTP status, the server's `x-request-id` (for correlation with API logs and Sentry) and field errors:

```typescript
async function send(path: string, init: RequestInit): Promise<Response> {
  const request = (token: string | null) =>
    fetch(`/api${path}`, { ...init, credentials: "same-origin", headers: { /* Bearer token */ } });
  const response = await request(await getAccessToken());
  if (response.status !== 401) return response;
  const refreshed = await refreshSession();
  return refreshed ? request(refreshed.accessToken) : response;
}
```

### UI Components

- **shadcn/ui** primitives in `src/components/ui/`, plus shared app pieces: `StatTile`, `FigureTile`, `FieldError`, `ConfirmDeleteDialog`, `AiCardShell` (the four-state shell every AI card renders in), `PageHeader`
- **Tailwind CSS v4**: utility-first styling with theme variables in `src/styles/globals.css`
- **Recharts**: financial visualizations, lazy-loaded through `components/charts/lazy-charts.tsx`
- **@tabler/icons-react**: icon library
- **sonner**: toast notifications
- **next-themes**: light/dark mode
- `cn()` from `@/lib/utils` merges class names (`clsx` + `tailwind-merge`)
- Sortable tables use `useTableSort` (`lib/use-table-sort.ts`)

### Monitoring

There is no analytics. **Sentry** (or a self-hosted GlitchTip, which speaks the same protocol) is optional on both apps: the web app via `@sentry/nextjs` (`sentry.client/server/edge.config.ts`, `global-error.tsx`, with PII scrubbing in `lib/sentry-scrub.ts`), on only when `NEXT_PUBLIC_SENTRY_DSN` is set at build time; the API via `@sentry/nestjs` with profiling, on only when `SENTRY_DSN` is set.

## Shared Packages

### @arcula/database

Prisma schema, one baseline migration, and client re-export. See [`db-schema.md`](./db-schema.md).

### @arcula/shared-types

TypeScript interfaces (`entities.ts`, `auth.ts`) and enums (`enums.ts`) — the single source of truth for data shapes, used by the API and the web.

### @arcula/shared-validators

Zod schemas (one file per entity/feature, including `auth.ts`) validating requests on the API and forms on the web:

```typescript
export const createTransactionSchema = z.object({
  amount: z.number().positive(),
  date: z.coerce.date(),
  type: z.nativeEnum(TransactionType),
  categoryId: z.string().uuid(),
  // ... other fields
});
```

The backend applies them with `ZodValidationPipe` at the controller level; the web frontend uses `zodResolver` with React Hook Form.

### @arcula/shared-utils

Pure helpers the web renders from (and often the API computes with), so the math exists once:

- `format.ts` — pt-BR/BRL formatting (`formatCurrency`, `formatDate`, `round2`, `round4`, `signedPercent`)
- `date.ts` — month ranges, UTC month bucketing (`toUtcMonth`, `addUtcMonths`), credit-card billing periods
- `installment.ts` — installment amount distribution
- `cdi.ts`, `benchmark.ts`, `xirr.ts` — CDI/benchmark returns and XIRR; `cdi.ts` exports the fallback `CDI_ANNUAL_RATE` (0.1425)
- `investment.ts` — `investedAmount`, `portfolioBreakdown`, `isStale`/`STALE_DAYS`
- `budget.ts`, `budget-target.ts` — budget helpers (`isSavingsBudget`, `assignedIdsFor`, target resolution)
- `planned-vs-realized.ts` — `realizedShare`
- `tags.ts` — `parseTags`
- `csv.ts` — CSV parsing
- `chat-conversation.ts` — `chatConversationReducer`, the web chat's state
- `category-icon.ts`, `constants.ts` — category icons and the bilingual default categories (`getDefaultCategories(locale)`)
- `system-category.ts` — the names of the system categories linked ledger rows are filed under

## Database Design

Plain PostgreSQL 16 with no row-level security. 24 models and 15 enums; the full field list, relations and ER diagram are in [`db-schema.md`](./db-schema.md). UUID primary keys, `Decimal(12,2)` for money, `@db.Date` for business dates, `createdAt`/`updatedAt` timestamps, `@map()`/`@@map()` for snake_case names. The migration history starts at one baseline (`20261220000000_baseline`), the squash of Fortuna's migrations at the fork.

### Key Patterns

**Accounts**: `User` is the login (email, argon2id hash, role, `disabledAt`); `Profile` shares its id and holds the person's settings. `RefreshToken`, `PasswordResetToken` and `Invite` store token hashes; `InstanceSettings` is one row with the sign-up mode.

**Cascade deletion**: `Profile` cascades from `User`, and every finance model cascades from `Profile`. Deleting a `users` row removes the account and all its data in one statement.

**Optional relations**: nullable foreign keys (`creditCardId`, `fundId`, `budgetGroupId`, `categoryId` on funds, wishlist `fundId`/`transactionId`) use `SetNull`, so records survive deletion of the thing they point at. Exceptions that cascade: parcelas with their installment purchase, and linked ledger transactions with their investment, movement or goal row. Transaction → Category is `Restrict`.

**Self-referential relations**: Investment and Fund use `parentId` to model contributions as child rows in the same table. Investments additionally have an `InvestmentMovement` ledger for aportes, resgates, proventos, and marcação-a-mercado value updates.

**Recurring transactions**: transactions sharing a `recurringGroupId` belong to one series; `recurrenceFrequency` distinguishes monthly from yearly (older series rows can lack it).

**Planned rows**: `Investment.isPlanned`, `Fund.isPlanned` and `InvestmentMovement.isPlanned` mark money not yet moved. `InstallmentPurchase.isPlanned` is different: a planned purchase's parcelas are ordinary PLANNED transactions that count in every aggregate (it answers "what if I buy this"); only marking them PAID is blocked.

**Budget groups**: a group aggregates spending from linked categories — or, depending on `sourceType`, from investments or goal deposits — against a default `monthlyTarget`, overridden per month by `BudgetGroupMonthlyTarget`. INVESTMENTS groups can set the target as a share of income (`incomePct`) and a `stretchTarget`.

### User Isolation

There is no RLS: only the API reaches Postgres (it has no published port in `compose.yml`), connecting as the table owner. Isolation between the users of one install is the API's job: `userId` in every query, `OwnedRefsService` for every client-sent id, and the cross-user-access integration suite for every route that takes an id. See [`db-schema.md`](./db-schema.md#user-isolation-no-rls).

## Authentication & Security

### Authentication Flow

```
First visit → middleware: no cookie, GET /api/auth/setup → needsSetup → /setup
           → POST /api/auth/setup → first user = ADMIN (advisory lock)

Sign-in    → POST /api/auth/login (argon2id verify)
           → { accessToken (15 min, in memory) } + arcula_refresh cookie (30 days, httpOnly)

Page load  → middleware: cookie present? (no verification) → route gating
           → session.ts: POST /api/auth/refresh → rotated cookie + new access token

API request → Authorization: Bearer <access token>
           → JwtAuthGuard: HS256 verify (alg, iss, aud pinned)
           → ActiveUsers: user exists, not disabled, role, token not older than tokensValidAfter (30 s cache)
           → @AdminOnly()? role must be ADMIN
           → request.userId set → @CurrentUserId() in controllers
```

### Security Measures

1. **Accounts in the API**: argon2id passwords, a dummy hash for unknown emails, one message for both login failures.
2. **Short access tokens**: 15-minute HS256 JWTs with algorithm, issuer and audience pinned; the role and the account state come from the database on every request (30 s cache), so a disabled or deleted account stops working at once on this process and within 30 seconds anywhere.
3. **Rotating refresh tokens**: stored as SHA-256, rotated on every use, family revoked on reuse after a 10-second grace; httpOnly, `SameSite=Strict` cookie, so refresh and logout need no CSRF token.
4. **User isolation**: `userId` filters in every query and ownership checks on every client-sent reference id (`OwnedRefsService`), proven per route by an integration suite (no RLS).
5. **Rate limiting**: global per-caller throttling (10 req/s, 100 req/min), keyed by IP before sign-in; 5 a minute per address on routes that check a secret; tighter on expensive AI endpoints.
6. **Security headers**: helmet on the API; security headers on the web app (`lib/security-headers.ts`).
7. **Small surface**: the database and the API publish no port; only the web container (or Caddy) is reachable. `robots.ts` disallows crawlers.
8. **Encryption at rest for secrets**: Google refresh tokens are AES-256-GCM encrypted (`GOOGLE_TOKEN_ENCRYPTION_KEY`); backups when `BACKUP_ENCRYPTION_KEY` is set (they contain password hashes).
9. **Propose-only AI writes**: the chat model can never write directly; the user confirms each write by id.
10. **Private by default**: no analytics, no outside call unless the admin configures one (SMTP, AI, S3, Google, Sentry); AI shows where data goes before a user's first request. **UUID primary keys** prevent enumeration; secrets live in `.env`, never in the repo.

## Data Flow

### Complete Request/Response Cycle

```
User action (e.g. create transaction)
  → React component: React Hook Form + Zod validation (client side)
  → React Query mutation (useCreateTransaction)
  → apiClient: attach the in-memory access token, POST /api/transactions (same origin)
  → Next.js rewrite → API_INTERNAL_URL/api/transactions
  → NestJS: JwtAuthGuard + UserThrottlerGuard
  → Controller: ZodValidationPipe + @CurrentUserId()
  → Use case (application layer): ownership checks, unit of work
  → Repository interface (domain layer, Symbol-injected)
  → Prisma repository (infrastructure layer, uow.client) → PostgreSQL
  → Mapper: Decimal → number → domain entity → toPlain()
  → JSON response (x-request-id header)
  → React Query: invalidate ["transactions"] and ["summary"], refetch
  → UI re-renders
```

### Query Invalidation Strategy

Mutations invalidate related queries to keep the UI in sync:

```typescript
// Transaction mutations invalidate:
["transactions"]            // Transaction lists
["summary"]                 // Monthly summary + trend (derived from transactions)
["installment-purchases"]   // When the row may be a parcela

// Investment mutations invalidate (they also write linked transactions):
["investments"]  ["summary"]  ["transactions"]  ["categories"]

// Credit card mutations invalidate:
["credit-cards"]
```

## Deployment Architecture

### CI Pipeline

GitHub Actions (`.github/workflows/ci.yml`) runs on push/PR to `master`:

1. **commitlint** (pull requests) — conventional commit messages.
2. **test** — install, `pnpm format:check`, `prisma generate`, build shared packages, `pnpm depcruise`, `pnpm check:size`, `pnpm check:layout`, `pnpm check:telemetry` (the images keep Prisma, Next.js and Sentry-build telemetry off), `pnpm knip` (unused files and dependencies), then every unit suite with its coverage gates: API (Jest), web, shared-utils, shared-validators (Vitest), plus Stryker mutation tests on shared-utils' money math (score 80 or more).
3. **integration** — Postgres 16 service, `prisma migrate deploy`, a `prisma migrate diff --exit-code` drift check against `schema.prisma`, then the API integration suite.
4. **build** (needs test) — `pnpm build` for all packages/apps, then `pnpm lint` (tsc) and `pnpm eslint`.
5. **e2e-smoke** (needs test) — the Playwright smoke set at desktop and 375 px phone widths, with axe accessibility checks, against the mock API.

`security.yml` runs gitleaks, `pnpm audit` and (on a public repository) CodeQL; Dependabot opens grouped weekly updates. See [`SECURITY-CHECKS.md`](./SECURITY-CHECKS.md).

### Release and Install

CI does not deploy. Pushing a `v*.*.*` tag runs `.github/workflows/release.yml`: it builds the API and web images for linux/amd64 and linux/arm64 (Raspberry Pi, most NAS boxes), pushes them to GHCR as `arcula-api` and `arcula-web` (tagged with the version, `major.minor` and `latest`), and creates a GitHub release with `compose.yml` and `.env.example` attached. Each install pulls them: `docker compose pull && docker compose up -d` (`ARCULA_VERSION` pins a tag). See [`SELF-HOSTING.md`](./SELF-HOSTING.md).

### Docker Configuration

Both apps ship multi-stage `node:22-alpine` Dockerfiles. The API image starts through `entrypoint.sh`, which runs `prisma migrate deploy` and **stops the container if it fails** — an API running against a schema it does not expect can corrupt data — then `exec node dist/main.js`, so DB migrations apply automatically on every upgrade. It runs as a non-root user and owns `/backups` (a volume). The web image uses Next.js standalone output (`node apps/web/server.js`) and is built with `API_INTERNAL_URL=http://api:3001`.

`compose.yml` runs:

- `postgres` (16-alpine, `pgdata` volume, internal network only, health-checked),
- `api` (env from `.env`; `DATABASE_URL`, `DIRECT_URL`, `API_PORT`, `BACKUP_DIR=/backups` and `TRUST_PROXY_HOPS` set by compose; `backups` volume; internal network only),
- `web` (no ports: only Caddy reaches it),
- `caddy` (`caddy reverse-proxy --from ${SITE_ADDRESS:-:80} --to web:3000`, the only published ports, `HTTP_PORT`/`HTTPS_PORT`; with a domain it gets certificates on its own),
- profile `ollama`: a local model server on the internal network only.

### Environment Configuration

**Development**: `apps/api/.env` (see `CONTRIBUTING.md`). **An install**: `.env` next to `compose.yml`, from `.env.example`. The full list with defaults is in `CLAUDE.md`; the groups are:

- Required: `APP_URL`, `AUTH_SECRET`, `POSTGRES_PASSWORD` (compose)
- Database: `DATABASE_URL`, `DIRECT_URL` (set by compose)
- API: `PORT`/`API_PORT`, `TRUST_PROXY_HOPS` (set by compose), `SENTRY_DSN`
- Email: `SMTP_URL`, `MAIL_FROM`
- AI: `AI_PROVIDER`, `ANTHROPIC_API_KEY`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, `AI_MODEL_FAST/SMART/VISION`
- Backup: `BACKUP_DIR`, `BACKUP_ENCRYPTION_KEY`, `BACKUP_RETENTION`, `BACKUP_S3_*`
- Google Drive: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GOOGLE_TOKEN_ENCRYPTION_KEY` (sync is off unless all four are set)
- Web: `API_INTERNAL_URL` (build time), `NEXT_PUBLIC_SENTRY_DSN` (build time)
- Compose: `SITE_ADDRESS`, `HTTP_PORT`, `HTTPS_PORT`, `ARCULA_VERSION`

## Testing Architecture

| Framework | Scope | Location | Coverage gate |
|-----------|-------|----------|---------------|
| Jest | API use cases, repositories, DAOs, guards, providers, mappers, CLI cores | `apps/api/src/**/*.spec.ts` | 75/75/75/75 |
| Vitest | Web components, hooks, `lib/` helpers | `apps/web/src/**/*.test.{ts,tsx}` | 81 stmts / 75 branches / 75 funcs / 84 lines |
| Vitest | shared-utils, shared-validators | `packages/*/src/*.test.ts` | 75/75/75/75 |
| Jest + Postgres | API over HTTP, raw SQL, unit-of-work rollbacks, races, backup/restore | `apps/api/test/integration/*.int-spec.ts` | none (CI `integration` job) |
| Playwright | Web E2E | `apps/web/integration-tests/` | smoke set in CI (`e2e-smoke`), the rest local |

- **Backend unit tests** mock repository and DAO interfaces with `jest.fn()` (never Prisma), and fake the unit of work as `{ run: jest.fn((work) => work()) }`. Only `prisma-*.repository.spec.ts` / `prisma-*.dao.spec.ts` fake a Prisma client, behind `new PrismaUnitOfWork(db as any)`, to assert the where clauses.
- **API integration tests** prove what a mock cannot: the raw `UPDATE ... FROM (VALUES ...)` in `updateEach`, that a unit of work rolls back, that account deletion removes every row in one statement and keeps the last-admin rule, that conditional updates let only one of two racing requests win (proposal claim, planned-purchase confirm, Drive sync lock, first-run setup, refresh-token rotation), and that a snapshot restores every login and row. `test/integration/http-app.ts` boots the real `AppModule` over HTTP with the real guard, cookies and rate limits (each `client()` call comes from a new address); `auth-flow` and `admin` drive setup, sign-in, refresh reuse, sessions, invites, resets and the admin routes through it. `cross-user-access` walks every route that takes an id as another user. In CI they run on a Postgres 16 service built from the real migrations. They truncate the database, so `test/integration/database.ts` refuses any URL that is not local with a name ending in `_test`.
- **Web tests** use Testing Library with shared factories/stubs and auth helpers in `src/test-utils/`; `vitest.setup.ts` resets the session store and mocks `next-themes`, `use-mobile`, `next-intl` and the tour provider; `__mocks__/zustand.ts` resets every store after each test.
- **Coverage floors are enforced by the coverage commands**, which CI runs for every workspace, measured over the whole source surface.
- **E2E**: `global-setup.ts` starts a mock API (`mock-api-server.ts`) on the port of `API_INTERNAL_URL` (default 3001), which answers the `/api/auth/*` routes and sets the refresh cookie, so no database or real API is needed; each spec mocks the data routes in the browser. It signs in through the real login page with a `{ locale: "en-US" }` context, because a pt-BR system locale would render the app in Portuguese and break the English label selectors. Fixtures (`Login`, `Form`, `Dialog`, `ApiMock`, `MonthSelector`) and page objects (`ListPagePO`, `DashboardPO`, `SidebarPO`) keep specs terse across 34 spec files. The smoke set (`smoke/`, desktop and 375 px phone projects, axe checks) runs in CI.

Convention: whenever user-facing web changes ship, bump `apps/web/package.json` and prepend a matching entry to `apps/web/src/features/changelog/changelog-data.ts`; `nextVersion()` computes the version and `changelog-version.test.ts` enforces it.

## Key Design Decisions

### Why Built-in Auth?

A self-hosted app for one household can't depend on a hosted identity service. Accounts live in the same Postgres as the data, so a backup holds everything and a restore brings the logins back. The design keeps the parts that are easy to get wrong small and tested: argon2id with a timing-safe unknown-email path, short access tokens that the guard checks against the database's current role and account state, rotating refresh tokens with reuse detection in an httpOnly `SameSite=Strict` cookie, and one-time hashed links for invites and resets. Email is optional: without SMTP the admin hands out reset links.

### Why One Origin?

The browser calls `/api` on the web app's own origin and Next forwards it. The refresh cookie is then first-party (`SameSite=Strict` works, no CORS preflights), the API and the database publish no port, and a reverse proxy in front needs to know about one service only.

### Why No RLS?

RLS backstopped a database that browsers could reach with an anon key. In Arcula nothing but the API reaches Postgres, as the table owner, so RLS would protect nothing. The isolation that matters is in the API, and it is tested route by route by the cross-user-access suite.

### Why Zod Schemas in a Shared Package?

The same schema validates client-side form input (React Hook Form) and server-side request bodies (`ZodValidationPipe`). This eliminates validation drift between frontend and backend.

### Why the Repository Pattern, a Unit of Work and DAOs?

The domain layer has no knowledge of Prisma; repositories and DAOs are mockable interfaces bound by Symbol tokens, so use-case unit tests mock the interface, never the ORM. The unit of work keeps multi-repository writes atomic without threading a transaction client through every signature. DAOs keep query-shaped, cross-table reads out of the repositories, which stay in the domain's language (see Unit of Work and DAOs).

### Why a Provider-Neutral AI Interface, Off by Default?

Feature code asks for a model **role** (`fast`/`smart`/`vision`), never a vendor or model ID. Swapping a model is an env-var change; swapping vendors is one new adapter class. The OpenAI-compatible adapter lets a household run a local model, so no financial data leaves the network; Anthropic stays available for those who choose it. AI is off until the admin picks a provider, `info()` says where data goes, and the app shows that before a user's first AI request. The caching decorator adds "no change in inputs → no recompute" semantics for free, and `isEnabled()` lets AI features degrade when AI is off.

### Why Propose-Only Agent Writes?

A model that can write directly can be talked into writing the wrong thing. The chat model only records proposals; the server resolves and validates the payload, renders the summary itself, and executes only on an explicit confirm by id after an atomic PENDING → EXECUTING claim. That is what makes "the user approved exactly this" true.

### Why CDI Rate Caching?

The BCB SGS API supplies the CDI rate (series 4189) for investment projections, plus daily CDI factors (series 12) and IPCA (series 433) for holding-period returns. The current-rate snapshot is cached for 1 hour and period accumulations for 6 hours; a fallback rate (`CDI_ANNUAL_RATE` = 14.25% p.a.) keeps projections working if the API is down. `MARKET_RATES=off` (`market-rates-setting.ts`; only `on` or `off`, anything else stops the API at boot) makes `BcbCdiService` send no request at all: the current rate is always the fallback (`rateDate` `"fallback"`) and the period accumulations are `null`, so the "% of CDI" uses the fallback rate and the real return is left out. The summary's `cdiPercentBase` (`history` | `current` | `builtIn`, shared-types `CdiPercentBase`) says which CDI the "% of CDI" was measured against, since the history can answer while today's rate is the fallback and the other way round; the web labels the share from it. The web's `cdiRateStatus` (`features/investments/lib/cdi-rate.ts`) reads the rate itself: `"fallback"` is the built-in rate, `isLive: false` with a real date is the last fetched rate served again after a failed refresh, and `useCdiRateNote` turns either into the sentence the CDI hints add.

### Why Self-Referential Relations for Contributions?

Investment and Fund contributions are child records with `parentId` in the same table: contribution history without extra tables, single-join queries, and contributions carry their own date/amount/isPlanned. Richer investment events (resgates, proventos, marcação) got their own `InvestmentMovement` ledger once a flat contribution list stopped being enough.

### Why Linked Ledger Transactions?

Money moved into an investment or a goal leaves the account that month. Writing it as a transaction makes the monthly balance drop the way the bank balance did, without each consumer re-deriving it. The cost is that readers that already count investments or goals directly must skip those rows, which `linked-rows.ts` centralizes.

### Why Zustand, and Only for Client State?

React Query handles all server state. Before zustand, shared client state was hand-rolled: the selected month was copied into six pages (and reset on every navigation), preferences were eight localStorage hooks synced with custom `window` events, and quick-add/monthly-review were untyped `CustomEvent`s. Zustand replaces those with typed stores and no providers. Copying API data into a store would create a second cache that drifts from React Query, so it is not allowed.

### Why Decimal(12,2) for Money?

Decimal avoids floating-point precision issues; `Decimal(12,2)` supports values up to 9,999,999,999.99. Mappers and DAOs convert to `number` at the boundary.

### Why a Global /api Prefix?

Separates API routes from frontend routes, lets the web app forward one path prefix to the API, and prevents route conflicts between Next.js and NestJS.
