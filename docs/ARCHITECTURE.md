# Architecture Documentation

## System Overview

Arcula is a full-stack TypeScript monorepo for managing personal finances: transactions, budgets, credit cards, installment purchases, investments, savings goals (funds), purchase wishlists, a pay-yourself-first spending allowance, and a set of AI-assisted features (chat assistant, insights, financial review, receipt scanning, statement import). The product targets the Brazilian market — BRL currency, pt-BR as the default locale — with full en/pt-BR internationalization.

This document is the deep dive. The day-to-day rules (conventions, commands, pitfalls) live in the root `CLAUDE.md`; the schema detail lives in [`db-schema.md`](./db-schema.md).

### Technology Stack

Two clients (web and mobile) talk to one API over HTTP with Supabase-issued bearer tokens:

```
┌───────────────────────────────┐  ┌───────────────────────────────┐
│  Web (Next.js 15 + React 19)  │  │  Mobile (Expo + React Native) │
│  Port 3000, PWA               │  │  expo-router, iOS/Android     │
└───────────────────────────────┘  └───────────────────────────────┘
                └───────────┬──────────────┘
                            ↓ HTTP + Bearer Token
┌─────────────────────────────────────────────────────────────┐
│  Backend (NestJS 11)                                         │
│  Port 3001, Global prefix: /api                              │
│  ├─ Anthropic API (AI features, provider-neutral adapter)    │
│  ├─ BCB SGS API (CDI/IPCA rates)                             │
│  ├─ Google OAuth + Drive/Sheets (one-way monthly sync)       │
│  └─ Supabase Storage (daily database snapshots)              │
└─────────────────────────────────────────────────────────────┘
                            ↓ Prisma ORM
┌─────────────────────────────────────────────────────────────┐
│  Database (PostgreSQL 16 via Supabase)                       │
│  Row Level Security enabled                                  │
└─────────────────────────────────────────────────────────────┘
```

### Monorepo Structure

Built with Turborepo and pnpm workspaces:

```
/
├── apps/
│   ├── api/              # NestJS backend
│   ├── web/              # Next.js frontend (PWA)
│   └── mobile/           # Expo React Native app
├── packages/
│   ├── database/         # Prisma schema, migrations, client re-export
│   ├── shared-types/     # TypeScript interfaces + enums
│   ├── shared-validators/# Zod schemas
│   └── shared-utils/     # Pure helpers shared by API, web and mobile
├── docker-compose.yml
├── turbo.json
└── tsconfig.base.json
```

Shared packages keep types and validation consistent across the stack. All packages are referenced via workspace protocol (`@arcula/*`), never by relative path.

## Backend Architecture

The backend follows **Domain-Driven Design (DDD)** with **Clean Architecture** principles. CRUD modules are organized into four layers; read-only and AI-backed modules intentionally skip the domain layer (see Module Registry).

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
│  - External services (BCB rates, Google APIs)                │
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
export class TransactionMapper {
  static toDomain(raw: PrismaTransaction): TransactionEntity {
    return new TransactionEntity({
      id: raw.id,
      amount: Number(raw.amount),  // Convert Decimal to number
      date: raw.date,
      // ... other fields
    });
  }
}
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

The only direct `PrismaService` readers in `modules/` are the backup snapshot and the profile export: both dump whole tables.

### Linked Ledger Transactions

Investing and goal deposits write a matching transaction so the month's cash flow shows them (`src/infrastructure/ledger/`, `LedgerModule`):

- `LinkedTransactionsService` creates one transaction for a new investment (opening amount, EXPENSE), an APORTE (EXPENSE) or RESGATE (RECEIVABLE) movement, a goal's opening amount and every goal contribution, in the same database transaction as the owning row. PROVENTO and MARCACAO write nothing. The transaction is PLANNED while the owning row is planned, PAID/RECEIVED otherwise.
- The rows are filed under a per-user system category ("Investimentos"/"Cofrinhos"), created on first use in the request's locale and found again by any localized name.
- The link is a Cascade FK on the transaction (`investmentId`, `investmentMovementId`, `fundContributionId`); edits to the owning row sync amount, date, title and status. Nothing was backfilled: rows created before the link have no transaction.
- `linked-rows.ts` holds the shared read helpers (`UNLINKED_TRANSACTION_WHERE`, `isLinkedTransaction`, `sumInvestedInRange`, `sumGoalDepositsInRange`). Consumers that read investments/funds directly (trend, allowance, copy-month) skip the linked rows to avoid double counting; the monthly summary keeps them in its totals on purpose.

### Reference Ownership

`OwnedRefsService` (`src/infrastructure/ownership/`) proves that every id a client sends (categoryId, creditCardId, fundId, …) belongs to the caller before a write stores it. A foreign or unknown id answers 404, the same as a missing one; a null id is a no-op.

### HTTP Middleware Stack

`app.setup.ts` applies the global middleware (kept out of `main.ts` so integration tests can exercise it without booting Prisma/Sentry):

- `trust proxy` set to `TRUST_PROXY_HOPS` (default 1 for Railway's edge; 0 disables), so `req.ip` is the real client
- JSON and urlencoded body limit raised to 8 MB (receipt scans post a base64-encoded image)
- `compression()` (Railway's edge does not gzip origin responses)
- `helmet()` security headers
- CORS restricted to `API_CORS_ORIGIN` origins, exposing the `x-request-id` header
- Global `/api` route prefix

Cross-cutting infrastructure registered in `app.module.ts` and its infrastructure modules:

- **Sentry** (`@sentry/nestjs` + `@sentry/profiling-node`) via `SentryModule.forRoot()`; `instrument.ts` is imported first in `main.ts`
- **Rate limiting** via a global `UserThrottlerGuard` (`APP_GUARD`): 10 req/s ("short") and 100 req/min ("medium"), keyed by a SHA-256 of the bearer token (by IP only without one), because every request reaches the API through a handful of proxy IPs. Expensive endpoints tighten it with `@Throttle`.
- **Structured logging** via `nestjs-pino` with a request-id middleware (`LoggingModule`), which also registers the global `AllExceptionsFilter` (`APP_FILTER`)
- **Scheduling** via `ScheduleModule.forRoot()` (see Scheduled Jobs)

### Scheduled Jobs

All jobs are `@Cron` methods in the API process:

| Schedule | Job | Purpose |
|---|---|---|
| `0 5 * * *` (daily, 05:00 UTC) | `BackupService` | Database snapshot to a private Supabase Storage bucket, AES-256-GCM encrypted when `BACKUP_ENCRYPTION_KEY` is set. See [`BACKUP.md`](./BACKUP.md). |
| `*/10 * * * *` | `AutoSyncDriveUseCase` | Syncs changed months to Google Drive for users with `autoSync`, least recently synced first. See [`GOOGLE-DRIVE-SYNC.md`](./GOOGLE-DRIVE-SYNC.md). |
| `7 * * * *` (hourly) | `ProposalService` | Expires stale chat proposals and fails ones stuck in EXECUTING. |
| `37 * * * *` (hourly) | `CompletePendingDeletionsUseCase` | Finishes account deletions that stopped between steps. |

### Authentication System

**Global guard**: `SupabaseAuthGuard` is bound via `APP_GUARD` inside `AuthModule`. All endpoints require authentication by default; `@Public()` marks exceptions (the health check). `@CurrentUserId()` reads the authenticated user id.

**Local token verification**: the guard verifies the bearer token with `supabase.auth.getClaims(token)`, which checks the signature against the project's cached JWKS without an auth-server round trip (symmetric tokens fall back to `getUser`). The verified user id is cached for 60 seconds under a SHA-256 of the token, never past the token's own `exp`. Both guard caches are bounded (5,000 entries).

**Auto-provisioning**: when the guard has not seen a profile for the user in the last hour, it checks the `profiles` row. If it is missing, the guard first asks Supabase (`getUser`) whether the login still exists — a locally verified token outlives a deleted account — and then upserts a `Profile` (displayName defaults to the email's local part; the user sets a real name during onboarding). Default categories are **not** created here: `SeedDefaultCategoriesUseCase` seeds them lazily the first time `GET /api/categories` runs for a user with no categories, in the request's locale (13 starter categories: 8 expense + 5 receivable, in English or Portuguese).

**Account deletion** runs in steps, with no transaction held open across the Supabase call: mark the profile (`deletionRequestedAt`), delete the Supabase login (`AUTH_USERS` port), then cascade the rows. If Supabase refuses, the mark is cleared and nothing is deleted. If the cascade fails after the login is gone, the hourly sweep finishes it.

### Module Registry

26 modules, all imported in `app.module.ts`.

Full DDD (domain + application + infrastructure + presentation):

| Module | Purpose |
|--------|---------|
| `categories` | Expense/receivable categories; lazy locale-aware default seeding; budget-group linking |
| `transactions` | Core financial records: expenses, receivables, recurring series, tags, card/goal links, bulk status changes |
| `credit-cards` | Cards with limit, brand, closing/due days, color/icon |
| `installments` | Installment purchases (real or planned); generates parcelas; confirm, reschedule, bulk edit/delete of parcelas |
| `investments` | Portfolio with movements (aporte/resgate/provento/marcação), benchmarks, CDI/IPCA projections; writes linked transactions |
| `funds` | Savings goals ("Cofrinhos" in the UI) with targets, deadlines, contributions; writes linked transactions |
| `purchase-wishlist` | Prioritized wishlist (term + tier), drag-reorder positions, goal link, scheduling as a transaction |
| `budget-groups` | Budget groups with a default and per-month targets, sourced from categories, investments, or goal deposits |
| `feedback` | In-app feedback/support/bug reports, optionally forwarded to `FEEDBACK_WEBHOOK_URL` |
| `google-drive` | Google OAuth connection and one-way sync of each month's transactions to a spreadsheet |
| `chat` | AI assistant: threads, messages, memories and proposed actions each have an entity and repository; reads via `CHAT_READ_DAO` |
| `profile` | Profile settings, data export, account deletion (`PROFILE_REPOSITORY` + `AUTH_USERS` port) |

Application + presentation only (read-only or AI-backed; skipping the domain layer is by design). Their reads go through DAOs, another module's exported repository token, or `SummaryModule`:

| Module | Purpose | AI role |
|--------|---------|---------|
| `summary` | Monthly summary + multi-month trend aggregation (exported to the AI modules) | — |
| `allowance` | Pay-yourself-first spending allowance for one month or a batch of months | — |
| `commitments` | Share of each upcoming month's income locked into parcelas and recurring bills | — |
| `health` | Public health check (`@Public()`) | — |
| `backup` | Daily snapshot + `POST /api/backup/run` for `BACKUP_ADMIN_USER_IDS` (flat module: service + controller) | — |
| `categorize` | Suggest a category for a transaction title | fast |
| `anomalies` | Detect unusual spending (rule-based candidates, AI explanation) | fast |
| `insights` | Narrative spending insights | smart |
| `review` | Six-month financial review: analysis, predictions, optimizations, watchouts (`GET /api/review`) | smart |
| `cashflow` | Cash-flow forecast | smart |
| `budget-recommendations` | Suggested budget targets | smart |
| `health-score` | Financial health score + explanation | smart |
| `import` | CSV/statement import: column mapping (smart) + bulk row categorization (fast) | smart + fast |
| `receipts` | Extract merchant/amount/date/category from a receipt photo | vision |

## AI Integration

AI lives behind a provider-neutral abstraction in `apps/api/src/infrastructure/ai/`. Feature code depends only on the `IAiProvider` interface and the `AI_PROVIDER` symbol — never on a vendor SDK or a hardcoded model ID.

### Provider Interface

```typescript
export type AiModelRole = "fast" | "smart" | "vision";

export interface IAiProvider {
  isEnabled(): boolean;                       // API key present?
  complete(options): Promise<AiCompletionResult>;          // single-shot
  completeWithTools(options): Promise<AiCompletionResult>; // agentic tool loop
  completeWithImage(options): Promise<AiCompletionResult>; // vision
}

export const AI_PROVIDER = Symbol("IAiProvider");
```

Callers request a **role**, not a model. The adapter resolves roles to concrete model IDs from config. Shared helpers: `languageName(locale)` (`infrastructure/i18n/locale.ts`) sets the answer language, and `parseModelJson` (`infrastructure/ai/model-json.ts`) parses a JSON answer, stripping code fences and returning `null` when it can't.

### Anthropic Adapter

`AnthropicAiProvider` implements the interface with `@anthropic-ai/sdk`:

- Default models: `fast` → `claude-haiku-4-5`, `smart` and `vision` → `claude-sonnet-4-6`. Each is overridable via `AI_MODEL_FAST` / `AI_MODEL_SMART` / `AI_MODEL_VISION`.
- Without `ANTHROPIC_API_KEY`, `isEnabled()` returns false and every provider method throws `ServiceUnavailableException` (503). Most features check `isEnabled()` first and return an empty or rule-based result instead (categorize, receipts, chat, anomalies, cashflow, budget recommendations, health score, import); insights and review call the provider directly, so they answer 503.
- System prompts get an ephemeral `cache_control` breakpoint by default (`cacheSystem`), so stable prompts are prompt-cached server-side.
- `completeWithTools` runs the tool-use loop (default cap: 6 iterations), accumulating token usage across turns; tool executor errors are returned to the model as tool results rather than thrown.

Swapping vendors means writing one new adapter and rebinding the `AI_PROVIDER` token in `AiModule`.

### Caching Decorator

`AiModule` binds `AI_PROVIDER` to `CachingAiProvider`, which wraps the Anthropic adapter and memoizes single-shot `complete()` calls by a hash of the full request (role + system + messages). A cache hit means the inputs are byte-identical — the underlying financial data hasn't changed — so the stored result is returned with zero token usage. TTL 6 h, max 500 entries (oldest evicted). Chat (tool use) and vision requests always pass through uncached.

### Chat Assistant

`POST /api/chat` (`AnswerChatUseCase`, `smart` role) persists each exchange in a `ChatThread` (auto-titled from the first question) and returns `{ answer, threadId, threadTitle, pendingActions }`.

- **Read tools** (`application/tools/read-tools.ts`, read-only): `get_monthly_summary`, `query_transactions` (month range and filters, 20 rows by default, 50 max), `list_categories`, `query_wishlist`.
- **Propose-only writes** (`application/proposals/action-registry.ts`): one `propose_<kind>` tool per registered action — `create_transaction`, `update_transaction`, `delete_transaction`, `create_category`, `create_wishlist_item`, `create_goal`, `remember_fact`. A tool call only records a PENDING `ProposedAction` with the validated, id-resolved payload; the summary and preview shown to the user are rendered server-side from that payload, never by the model. `POST /api/chat/actions/:id/confirm` (id only, no body) atomically claims PENDING → EXECUTING and runs it; a proposal expires after 30 minutes. The registry file contains a deliberate NUL byte (the separator in `fingerprintOf`).
- **Memories**: after each answer, `ExtractAssistantMemoriesUseCase` (`fast` role) saves up to 3 durable facts per turn, capped at 40 per user (oldest pruned). Users can list, add, edit and delete them at `/api/chat/memories`. Remembered facts are injected into the system prompt.
- The system prompt pins today's date, BRL formatting, and the response language from `?locale=`.

## Frontend Architecture (Web)

The web app uses Next.js 15 with the App Router and React 19, organized into feature modules. It is a PWA with a hand-rolled service worker (`public/sw.js`), a generated manifest (`app/manifest.ts`), generated icons (`app/pwa-icon/[size]`, `app/apple-icon.tsx`), and an `/offline` fallback page.

### Route Organization

```
app/
├── (auth)/                    # Unauthenticated routes
│   ├── login/  signup/
│   ├── forgot-password/  update-password/
├── (dashboard)/               # Authenticated routes with sidebar
│   ├── page.tsx               # Dashboard home
│   ├── chat/          review/        projection/
│   ├── transactions/  import/        credit-cards/  installments/
│   ├── budget-groups/ funds/         investments/   purchase-wishlist/
│   ├── categories/    settings/      learn/         changelog/
├── welcome/                   # Public landing page
├── onboarding/                # Post-signup wizard
├── terms/  privacy/           # Legal pages
├── offline/                   # PWA offline fallback
├── auth/callback/             # Supabase auth callback
├── pwa-icon/[size]/  apple-icon.tsx
├── manifest.ts  robots.ts  sitemap.ts  opengraph-image.tsx
└── layout.tsx  not-found.tsx  global-error.tsx
```

Route groups `(auth)` and `(dashboard)` organize pages without affecting URL structure. The sidebar (`components/layout/sidebar.tsx`) groups the dashboard pages as Overview (dashboard, assistant, review, projection), Money (transactions, import, credit cards, installments), Plan (budgets, goals, investments, wishlist) and Setup (categories).

**Middleware** (`updateSession` in `lib/supabase/middleware.ts`): PWA/SEO assets and the auth callback always pass. A request with no `sb-…-auth-token` cookie skips the session check entirely (the visitor is logged out). Otherwise `supabase.auth.getClaims()` verifies the access token locally against Supabase's cached signing key, refreshing an expired session first. Logged-out visitors to `/` are rewritten to `/welcome` and other private paths redirect to `/login`; logged-in users are redirected away from auth and landing pages.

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

Features (28): `allowance`, `anomalies`, `budget-groups`, `budget-recommendations`, `cashflow`, `categories`, `changelog`, `chat`, `commitments`, `credit-cards`, `feedback`, `funds`, `google-drive`, `guides` (help dialogs, `?guide=` deep links, `/learn` hub, coachmark tours), `health-score`, `import`, `insights`, `installments`, `investments`, `legal`, `marketing` (landing), `notifications`, `onboarding`, `profile`, `projection` (client-side savings projection from the trend, goals and wishlist; no API of its own), `purchase-wishlist`, `review`, `transactions`.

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

### Internationalization

The app is fully bilingual via **next-intl** without locale URL prefixes:

- Locales: `en` and `pt-BR`; default is `pt-BR` (Brazil-first — visitors with no preference get Portuguese).
- Locale resolution (`src/i18n/request.ts`): `locale` cookie first, then `Accept-Language` negotiation, then the default.
- Message catalogs live in `apps/web/messages/en.json` and `pt-BR.json`. Every user-facing string must exist in **both** files; `src/lib/messages-parity.test.ts` fails otherwise.
- User-facing AI endpoints receive `?locale=` and answer in that language; default categories and the ledger's system categories are also created in the request's locale.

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

**Form state**: React Hook Form with `zodResolver`; auth/password forms share their schemas in `lib/auth-forms.ts`.

### API Client

`lib/api-client.ts` is a typed fetch wrapper that prepends `${NEXT_PUBLIC_API_URL}/api` to every path, injects the Supabase access token (refreshing the session if it has none), and normalizes errors into an `ApiError` carrying the message, HTTP status, the server's `x-request-id` (for support correlation with API logs and Sentry) and field errors:

```typescript
export const apiClient = {
  async get<T>(path: string): Promise<T> {
    const headers = await getAuthHeaders(); // Bearer token from Supabase session
    const response = await fetch(`${API_URL}/api${path}`, { headers });
    return handleResponse<T>(response);     // throws ApiError with x-request-id
  },
  // post, patch, delete follow the same pattern
};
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

### Analytics & Monitoring

**PostHog** (`lib/analytics.ts`): ships dormant — a no-op unless `NEXT_PUBLIC_POSTHOG_KEY` is set. Privacy-first configuration: opted out by default and opted in only on cookie-banner consent (`arcula-cookie-consent` key), identified-only profiles, no autocapture, no session recording, respects Do-Not-Track. Pageviews are captured manually on route change.

**Sentry**: both apps report errors — the web app via `@sentry/nextjs` (`sentry.client/server/edge.config.ts`, `global-error.tsx`, with PII scrubbing in `lib/sentry-scrub.ts`), the API via `@sentry/nestjs` with profiling.

## Mobile Architecture

`apps/mobile` is an Expo (SDK 56, React Native 0.85) app using **expo-router** file-based navigation. It consumes the same API and Supabase project as the web app.

```
apps/mobile/src/
├── app/                # expo-router routes
│   ├── (app)/          # 5 tabs: index (dashboard), transactions,
│   │                   #   funds, investments, more
│   ├── sign-in.tsx  sign-up.tsx  onboarding.tsx  ...
│   └── 35 stack screens (chat, chat-history, assistant-memory, insights,
│       wishlist, installments, budgets, credit-cards, new-* forms,
│       contributions, movements, settings, search, notifications, ...)
├── api/use-finances.ts # All React Query hooks
├── components/         # Charts, forms, FAB, month switcher, UI kit,
│                       #   per-screen form folders (new-transaction/, ...)
├── lib/                # api.ts (fetch wrapper), auth.tsx, supabase.ts,
│                       # secure-session-storage.ts, i18n.tsx + messages/,
│                       # theme, biometric, notifications, reminders,
│                       # quick-actions, prefs, guides, changelog-data
├── screen-tests/       # Vitest screen tests
└── test-utils/
```

Key characteristics:

- **Auth**: `@supabase/supabase-js` with the session in the device keychain/keystore (`secure-session-storage.ts`: `expo-secure-store`, chunked because SecureStore caps a value at 2048 bytes; an old AsyncStorage session is migrated on first read). Optional biometric lock via `expo-local-authentication` (`BiometricGate`).
- **Data**: TanStack React Query over a typed fetch wrapper (`lib/api.ts`) that targets `EXPO_PUBLIC_API_URL` and attaches the Supabase bearer token. AI screens are generate-on-demand (`enabled: false` + `staleTime: Infinity`) and request pt-BR.
- **Mutation errors**: no global handler by design (form screens show their own error); a mutation either passes `onError: alertError` (`useMutationErrorAlert`) or awaits `mutateAsync` in try/catch.
- **Forms**: one fields object per screen via `useFormFields`, with initial values, `canSave` and payload builders as pure functions in `components/<screen>/<thing>-form.ts`.
- **Shared packages**: depends on `shared-types` and `shared-utils` only (not `shared-validators`).
- **i18n**: `lib/i18n.tsx` with locales `en`/`pt`, persisted in AsyncStorage. The catalog is typed (`lib/messages/en.ts` defines `MessageKey`, `pt.ts` is `Record<MessageKey, string>`), so a missing key fails `tsc`. Older screens still use English literals.
- **Native features**: local notifications/bill reminders (`expo-notifications`), home-screen quick actions (`expo-quick-actions`), image picking for receipt scans (`expo-image-picker`).
- **Changelog**: its own, in `lib/changelog-data.ts`.
- **Testing**: Vitest + happy-dom rendering through `react-native-web`.

## Shared Packages

### @arcula/database

Prisma schema, migrations, and client re-export. See [`db-schema.md`](./db-schema.md).

### @arcula/shared-types

TypeScript interfaces (`entities.ts`) and enums (`enums.ts`) — the single source of truth for data shapes, used by API, web, and mobile.

### @arcula/shared-validators

Zod schemas (one file per entity/feature) validating requests on the API and forms on the web:

```typescript
export const createTransactionSchema = z.object({
  amount: z.number().positive(),
  date: z.coerce.date(),
  type: z.nativeEnum(TransactionType),
  categoryId: z.string().uuid(),
  // ... other fields
});
```

The backend applies them with `ZodValidationPipe` at the controller level; the web frontend uses `zodResolver` with React Hook Form. Mobile does not depend on this package.

### @arcula/shared-utils

Pure helpers both apps (and often the API) render from, so the math exists once:

- `format.ts` — pt-BR/BRL formatting (`formatCurrency`, `formatDate`, `round2`, `round4`, `signedPercent`)
- `date.ts` — month ranges, UTC month bucketing (`toUtcMonth`, `addUtcMonths`), credit-card billing periods
- `installment.ts` — installment amount distribution
- `cdi.ts`, `benchmark.ts`, `xirr.ts` — CDI/benchmark returns and XIRR; `cdi.ts` exports the fallback `CDI_ANNUAL_RATE` (0.1425)
- `investment.ts` — `investedAmount`, `portfolioBreakdown`, `isStale`/`STALE_DAYS`
- `budget.ts`, `budget-target.ts` — budget helpers (`isSavingsBudget`, `assignedIdsFor`, target resolution)
- `planned-vs-realized.ts` — `realizedShare`
- `tags.ts` — `parseTags`
- `csv.ts` — CSV parsing
- `chat-conversation.ts` — `chatConversationReducer`, shared by the web and mobile chat
- `category-icon.ts`, `constants.ts` — category icons and the bilingual default categories (`getDefaultCategories(locale)`)

## Database Design

PostgreSQL 16 hosted on Supabase with Row Level Security (RLS) enabled on every table. 18 models and 14 enums; the full field list, relations and ER diagram are in [`db-schema.md`](./db-schema.md). UUID primary keys, `Decimal(12,2)` for money, `@db.Date` for business dates, `createdAt`/`updatedAt` timestamps, `@map()`/`@@map()` for snake_case names.

### Key Patterns

**Cascade deletion**: every model cascades from Profile. Deleting a user removes all associated data.

**Optional relations**: nullable foreign keys (`creditCardId`, `fundId`, `budgetGroupId`, `categoryId` on funds, wishlist `fundId`/`transactionId`) use `SetNull`, so records survive deletion of the thing they point at. Exceptions that cascade: parcelas with their installment purchase, and linked ledger transactions with their investment, movement or goal row. Transaction → Category is `Restrict`.

**Self-referential relations**: Investment and Fund use `parentId` to model contributions as child rows in the same table. Investments additionally have an `InvestmentMovement` ledger for aportes, resgates, proventos, and marcação-a-mercado value updates.

**Recurring transactions**: transactions sharing a `recurringGroupId` belong to one series; `recurrenceFrequency` distinguishes monthly from yearly (older series rows can lack it).

**Planned rows**: `Investment.isPlanned`, `Fund.isPlanned` and `InvestmentMovement.isPlanned` mark money not yet moved. `InstallmentPurchase.isPlanned` is different: a planned purchase's parcelas are ordinary PLANNED transactions that count in every aggregate (it answers "what if I buy this"); only marking them PAID is blocked.

**Budget groups**: a group aggregates spending from linked categories — or, depending on `sourceType`, from investments or goal deposits — against a default `monthlyTarget`, overridden per month by `BudgetGroupMonthlyTarget`. INVESTMENTS groups can set the target as a share of income (`incomePct`) and a `stretchTarget`.

### Row Level Security

Every table gets RLS enabled plus per-operation policies (`*_select_own`, `*_insert_own`, `*_update_own`, `*_delete_own`) restricting rows to `user_id = auth.uid()` (`id = auth.uid()` for profiles), shipped as Prisma migrations. This blocks access through Supabase's anon key/PostgREST; Prisma connects as the owner and bypasses RLS. **Every new table needs its RLS migration.**

```sql
CREATE POLICY "transactions_select_own" ON "transactions"
  FOR SELECT USING (user_id = auth.uid());
```

Deliberate exceptions: `proposed_actions` is SELECT-only (its rows are queued writes; letting the browser write them would allow tampering or replay), and `google_drive_connections` / `drive_month_sheets` have RLS with no policies and all grants revoked from `anon`/`authenticated` (they hold a Google credential and sync state the browser never reads).

## Authentication & Security

### Authentication Flow

```
User Login → Supabase Auth (email/password) → Session (cookies on web,
                                               SecureStore on mobile)

Web Request → middleware updateSession() → no auth cookie: logged out;
             else getClaims() (local JWT check, refresh if expired) → route gating

API Request → Bearer token in Authorization header
           → SupabaseAuthGuard: 60s token-hash cache, else
             supabase.auth.getClaims(token) (local JWKS check)
           → Profile checked hourly; created on first sight after getUser()
             confirms the login still exists
           → request.userId set → @CurrentUserId() in controllers
```

### Frontend Authentication

**Supabase clients**: `@supabase/ssr` provides the browser client (`lib/supabase/client.ts`) and a server client wired to Next.js cookies (`lib/supabase/server.ts`). Middleware runs `updateSession` on every non-static request to keep the session fresh and enforce the public/private route split (see Route Organization). Sign-out clears per-user local data (`SessionCleanupProvider`, `clearLocalUserData`).

### Security Measures

1. **Row Level Security**: per-user policies on every table (multi-tenant isolation at the DB level).
2. **Token validation**: every request token's signature and expiry verified (locally, with a short cache that never outlives the token).
3. **Ownership checks**: every client-sent reference id verified against the caller (`OwnedRefsService`).
4. **Rate limiting**: global per-caller throttling (10 req/s, 100 req/min), tighter on expensive AI endpoints.
5. **Security headers**: helmet on the API; security headers on the web app (`lib/security-headers.ts`).
6. **CORS**: restricted to configured origins (`API_CORS_ORIGIN`).
7. **Encryption at rest for secrets**: Google refresh tokens are AES-256-GCM encrypted (`GOOGLE_TOKEN_ENCRYPTION_KEY`); backups optionally (`BACKUP_ENCRYPTION_KEY`).
8. **Propose-only AI writes**: the chat model can never write directly; the user confirms each write by id.
9. **httpOnly cookies** for web sessions; **UUID primary keys** prevent enumeration; secrets live in environment variables, never in the repo.

## Data Flow

### Complete Request/Response Cycle

```
User action (e.g. create transaction)
  → React component: React Hook Form + Zod validation (client side)
  → React Query mutation (useCreateTransaction)
  → apiClient: attach Supabase Bearer token, POST {API_URL}/api/transactions
  → NestJS: UserThrottlerGuard + SupabaseAuthGuard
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

GitHub Actions (`.github/workflows/ci.yml`) runs on push/PR to `master` with three jobs:

1. **test** — install, `prisma generate`, build shared packages, then run every unit suite with its coverage gates: API (Jest), web, mobile, shared-utils, shared-validators (Vitest).
2. **integration** — Postgres 16 service, `supabase-auth-stub.sql`, `prisma migrate deploy`, a `prisma migrate diff --exit-code` drift check against `schema.prisma`, then the API integration suite.
3. **build** (needs test) — `pnpm build` for all packages/apps, then `pnpm lint` (tsc).

**Deploy**: CI does not deploy. Each install runs its own Docker Compose stack.

### Docker Configuration

Both apps ship multi-stage `node:22-alpine` Dockerfiles. The API image starts through `entrypoint.sh`, which runs `prisma migrate deploy` (logging a warning and starting anyway if it fails) and then `exec node dist/main.js`, so DB migrations apply automatically on every API deploy. The web image uses Next.js standalone output (`node apps/web/server.js`). `docker-compose.yml` runs the full stack locally (db + migrate + api + web).

### Environment Configuration

**Development**: `.env` files per app. **Production**: Railway service variables. The full list with defaults is in `CLAUDE.md`; the groups are:

- Database and auth: `DATABASE_URL` (pooled), `DIRECT_URL` (migrations), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
- API: `PORT`/`API_PORT`, `API_CORS_ORIGIN`, `TRUST_PROXY_HOPS`, `SENTRY_DSN`, `FEEDBACK_WEBHOOK_URL`
- AI: `ANTHROPIC_API_KEY`, optional `AI_MODEL_FAST/SMART/VISION`
- Backup: `BACKUP_ADMIN_USER_IDS`, `BACKUP_ENCRYPTION_KEY`
- Google Drive: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GOOGLE_TOKEN_ENCRYPTION_KEY` (sync is off unless all four are set)
- Web: `NEXT_PUBLIC_SUPABASE_URL/ANON_KEY`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_POSTHOG_KEY/HOST`, `NEXT_PUBLIC_SITE_URL`
- Mobile: `EXPO_PUBLIC_SUPABASE_URL/ANON_KEY`, `EXPO_PUBLIC_API_URL`

### Hosting

Self-hosted: Postgres, the API and the web app run in Docker Compose on the owner's server.

## Testing Architecture

| Framework | Scope | Location | Coverage gate |
|-----------|-------|----------|---------------|
| Jest | API use cases, repositories, DAOs, guards, mappers | `apps/api/src/**/*.spec.ts` | 75/75/75/75 |
| Vitest | Web components, hooks, `lib/` helpers | `apps/web/src/**/*.test.{ts,tsx}` | 81 stmts / 75 branches / 75 funcs / 84 lines |
| Vitest | Mobile screens + libs | `apps/mobile/src/**/*.test.{ts,tsx}` | 75/75/75/75 |
| Vitest | shared-utils, shared-validators | `packages/*/src/*.test.ts` | 75/75/75/75 |
| Jest + Postgres | API raw SQL, unit-of-work rollbacks, races | `apps/api/test/integration/*.int-spec.ts` | none (CI `integration` job) |
| Playwright | Web E2E | `apps/web/integration-tests/` | not in CI |

- **Backend unit tests** mock repository and DAO interfaces with `jest.fn()` (never Prisma), and fake the unit of work as `{ run: jest.fn((work) => work()) }`. Only `prisma-*.repository.spec.ts` / `prisma-*.dao.spec.ts` fake a Prisma client, behind `new PrismaUnitOfWork(db as any)`, to assert the where clauses.
- **API integration tests** prove what a mock cannot: the raw `UPDATE ... FROM (VALUES ...)` in `updateEach`, that a unit of work rolls back, that account deletion keeps every row when Supabase refuses, and that conditional updates let only one of two racing requests win (proposal claim, planned-purchase confirm, Drive sync lock). A race test holds the row lock until both requests wait on it, so a read-then-write would fail it. In CI they run on a Postgres 16 service built from the real migrations, after `test/integration/supabase-auth-stub.sql` stands in for Supabase's `auth.uid()` and roles. They truncate the database, so `test/integration/database.ts` refuses any URL that is not local with a name ending in `_test`.
- **Web tests** use Testing Library with shared factories/stubs in `src/test-utils/`; global mocks for `next-themes`, `use-mobile`, and the Supabase client live in `vitest.setup.ts`; `__mocks__/zustand.ts` resets every store after each test.
- **Coverage floors are enforced by the coverage commands**, which CI runs for every workspace, measured over the whole source surface.
- **E2E** runs locally only: `global-setup.ts` boots a mock Supabase server (`mock-supabase-server.ts`, port taken from `NEXT_PUBLIC_SUPABASE_URL`) so no real auth backend is needed, and creates its browser context with `{ locale: "en-US" }` because a pt-BR system locale would render the app in Portuguese and break the English label selectors. Fixtures (`Login`, `Form`, `Dialog`, `ApiMock`, `MonthSelector`) and page objects (`ListPagePO`, `DashboardPO`, `SidebarPO`) keep specs terse across 36 spec files in 27 feature directories.

Convention: whenever user-facing web changes ship, bump `apps/web/package.json` and prepend a matching entry to `apps/web/src/features/changelog/changelog-data.ts`; `nextVersion()` computes the version and `changelog-version.test.ts` enforces it.

## Key Design Decisions

### Why Supabase for Auth Only?

Supabase provides robust authentication with minimal setup, but all data access goes through Prisma instead of Supabase client libraries. This gives full control over schema and migrations, type-safe queries, and consistent data access patterns — while RLS still backstops the anon-key surface. Supabase Storage is used only for the server-side backup snapshots.

### Why Zod Schemas in a Shared Package?

The same schema validates client-side form input (React Hook Form) and server-side request bodies (`ZodValidationPipe`). This eliminates validation drift between frontend and backend.

### Why the Repository Pattern, a Unit of Work and DAOs?

The domain layer has no knowledge of Prisma; repositories and DAOs are mockable interfaces bound by Symbol tokens, so use-case unit tests mock the interface, never the ORM. The unit of work keeps multi-repository writes atomic without threading a transaction client through every signature. DAOs keep query-shaped, cross-table reads out of the repositories, which stay in the domain's language (see Unit of Work and DAOs).

### Why a Provider-Neutral AI Interface?

Feature code asks for a model **role** (`fast`/`smart`/`vision`), never a vendor or model ID. Swapping a model is an env-var change; swapping vendors is one new adapter class bound to `AI_PROVIDER`. The caching decorator adds "no change in inputs → no recompute" semantics for free, and `isEnabled()` lets AI features degrade when no API key is configured.

### Why Propose-Only Agent Writes?

A model that can write directly can be talked into writing the wrong thing. The chat model only records proposals; the server resolves and validates the payload, renders the summary itself, and executes only on an explicit confirm by id after an atomic PENDING → EXECUTING claim. That is what makes "the user approved exactly this" true.

### Why CDI Rate Caching?

The BCB SGS API supplies the CDI rate (series 4189) for investment projections, plus daily CDI factors (series 12) and IPCA (series 433) for holding-period returns. The current-rate snapshot is cached for 1 hour and period accumulations for 6 hours; a fallback rate (`CDI_ANNUAL_RATE` = 14.25% p.a.) keeps projections working if the API is down.

### Why Self-Referential Relations for Contributions?

Investment and Fund contributions are child records with `parentId` in the same table: contribution history without extra tables, single-join queries, and contributions carry their own date/amount/isPlanned. Richer investment events (resgates, proventos, marcação) got their own `InvestmentMovement` ledger once a flat contribution list stopped being enough.

### Why Linked Ledger Transactions?

Money moved into an investment or a goal leaves the account that month. Writing it as a transaction makes the monthly balance drop the way the bank balance did, without each consumer re-deriving it. The cost is that readers that already count investments or goals directly must skip those rows, which `linked-rows.ts` centralizes.

### Why Zustand, and Only for Client State?

React Query handles all server state. Before zustand, shared client state was hand-rolled: the selected month was copied into six pages (and reset on every navigation), preferences were eight localStorage hooks synced with custom `window` events, and quick-add/monthly-review were untyped `CustomEvent`s. Zustand replaces those with typed stores and no providers. Copying API data into a store would create a second cache that drifts from React Query, so it is not allowed.

### Why Decimal(12,2) for Money?

Decimal avoids floating-point precision issues; `Decimal(12,2)` supports values up to 9,999,999,999.99. Mappers and DAOs convert to `number` at the boundary.

### Why a Global /api Prefix?

Separates API routes from frontend routes, simplifies reverse-proxy configuration, and prevents route conflicts between Next.js and NestJS.
