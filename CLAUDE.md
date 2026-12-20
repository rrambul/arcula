# CLAUDE.md - Project Intelligence

## Project Overview

**Arcula** — a personal finance app for the Brazilian market (default locale pt-BR, currency BRL, fully i18n'd with English as the second locale). Tracks spending, income, credit cards, installment purchases, investments, savings goals ("Cofrinhos"), budgets, and purchase wishlists on a monthly basis, plus a pay-yourself-first spending allowance, future-income commitment and a savings projection, with an AI copilot (chat assistant, insights, monthly financial review, anomaly detection, health score, budget recommendations, cash-flow forecast, CSV import mapping, receipt scanning, category suggestions). Ships as a Next.js web app (PWA) plus an Expo mobile app. Deployed to Railway. See `NORTHSTAR.md` for the product roadmap, `docs/ARCHITECTURE.md` for deep architecture, and the per-directory `AGENTS.md` files for area-specific knowledge.

**UI vs internal naming**: the UI says Goals/Cofrinhos, Income, and Budgets; the code says `Fund`, `RECEIVABLE`, and `BudgetGroup`. Don't rename code to match UI copy.

## Tech Stack

| Layer | Technology |
|---|---|
| Monorepo | Turborepo + pnpm workspaces (pnpm 10.12.3, Node >=20) |
| Language | TypeScript 5.7+ (strict mode, ES2022 target) |
| Web frontend | Next.js 15 (App Router) + React 19, PWA (manifest + service worker) |
| Mobile app | Expo ~56 + React Native 0.85 + expo-router (apps/mobile) |
| UI | Tailwind CSS v4 + shadcn/ui + Recharts + **@tabler/icons-react** (not lucide or Phosphor) |
| i18n | next-intl (`messages/en.json` + `messages/pt-BR.json`, default pt-BR) |
| State | TanStack React Query v5 (server state, web + mobile); zustand (shared client state, web) |
| Forms | React Hook Form + @hookform/resolvers + Zod |
| Backend | NestJS 11 (DDD + Clean Architecture), helmet, compression, @nestjs/throttler, nestjs-pino |
| AI | Anthropic SDK behind a swappable role-based provider (`apps/api/src/infrastructure/ai/`) |
| Database | PostgreSQL 16 via Supabase + Prisma 6 ORM (RLS on every table) |
| Auth | Supabase Auth (@supabase/ssr on web, @supabase/supabase-js on mobile) |
| Validation | Zod (shared between frontend and backend) |
| Observability | Sentry (web + api), PostHog analytics (web), pino logs with `x-request-id` |
| Container | Docker + Docker Compose |
| CI | GitHub Actions (Node 22) |

## Project Structure

```
/
├── apps/
│   ├── api/                          # NestJS backend (port 3001)
│   │   └── src/
│   │       ├── main.ts               # Bootstrap (imports instrument.ts first)
│   │       ├── app.setup.ts          # Global middleware (helmet, CORS, 8mb JSON, prefix "/api")
│   │       ├── instrument.ts         # Sentry init
│   │       ├── app.module.ts
│   │       ├── infrastructure/
│   │       │   ├── ai/               # IAiProvider + AI_PROVIDER symbol, Anthropic + caching providers
│   │       │   ├── auth/             # SupabaseAuthGuard (global), @CurrentUserId, @Public
│   │       │   ├── crypto/           # AES-256-GCM helpers (Drive tokens, backups)
│   │       │   ├── filters/          # Global exception filter
│   │       │   ├── i18n/             # normalizeLocale, languageName
│   │       │   ├── ledger/           # linked transactions for investments/goal deposits + linked-rows filters
│   │       │   ├── logging/          # pino + request-id
│   │       │   ├── ownership/        # OwnedRefsService (asserts a client-supplied id belongs to the user)
│   │       │   ├── pipes/            # ZodValidationPipe
│   │       │   ├── prisma/           # PrismaService (singleton)
│   │       │   ├── throttling/       # UserThrottlerGuard (rate limit per caller, not per IP)
│   │       │   └── unit-of-work/     # IUnitOfWork + UNIT_OF_WORK, PrismaUnitOfWork (AsyncLocalStorage)
│   │       └── modules/              # 27 modules — see Module Registry below
│   ├── web/                          # Next.js frontend (port 3000)
│   │   ├── messages/                 # en.json + pt-BR.json (next-intl catalogs)
│   │   ├── integration-tests/        # Playwright E2E (fixtures, page-objects, mock Supabase)
│   │   └── src/
│   │       ├── app/
│   │       │   ├── (auth)/           # login, signup, forgot-password, update-password
│   │       │   ├── (dashboard)/      # home, budget-groups, categories, changelog, chat,
│   │       │   │                     # credit-cards, funds, import, installments, investments,
│   │       │   │                     # learn, projection, purchase-wishlist, review, settings,
│   │       │   │                     # transactions
│   │       │   ├── welcome/          # Public marketing landing
│   │       │   ├── onboarding/, offline/, privacy/, terms/, auth/callback/, pwa-icon/[size]/
│   │       │   └── manifest.ts, robots.ts, sitemap.ts, opengraph-image.tsx
│   │       ├── components/           # auth, charts, dashboard, layout (sidebar), providers, pwa, ui
│   │       ├── features/             # 28 feature modules (api/ + components/ + lib/ + index.ts)
│   │       ├── i18n/                 # next-intl config (locales, cookie/Accept-Language resolution)
│   │       ├── lib/                  # api-client, supabase, analytics (PostHog), app-version, utils,
│   │       │                         # stores/ (zustand), use-dialog-state, use-patch-state, use-table-sort
│   │       ├── test-utils/           # factories, query stubs, query wrapper
│   │       └── middleware.ts         # Auth-based route protection
│   └── mobile/                       # Expo app (expo-router)
│       └── src/
│           ├── api/use-finances.ts   # All React Query hooks in one file
│           ├── app/                  # (app)/ tab group (index, transactions, funds, investments,
│           │                         # more) + ~35 stack screens (chat, insights, wishlist, ...)
│           ├── components/           # ui.tsx, field-styles, per-screen form folders (<screen>/<thing>-form.ts)
│           ├── lib/                  # auth, api, i18n, biometric, notifications, theme, guides
│           └── screen-tests/         # Vitest screen tests (react-native-web)
├── packages/
│   ├── database/                     # Prisma schema + ~45 migrations + client re-export
│   ├── shared-types/                 # entities.ts (~45 types) + enums.ts (10 enums)
│   ├── shared-validators/            # 16 Zod schema files (one per entity/feature, + limits)
│   └── shared-utils/                 # benchmark, budget, budget-target, category-icon, cdi,
│                                     # chat-conversation, constants, csv, date, format,
│                                     # installment, investment, planned-vs-realized, tags, xirr
├── supabase/                         # Local Supabase config + seed
├── docker-compose.yml
├── turbo.json
└── docs/                             # ARCHITECTURE.md, db-schema.md, BACKUP.md, GOOGLE-DRIVE-SYNC.md,
                                      # northstars, market analysis
```

**API module registry** (`apps/api/src/modules/`): full-DDD modules — budget-groups, categories, credit-cards, feedback, funds, google-drive (one-way sync to one spreadsheet per month; see `docs/GOOGLE-DRIVE-SYNC.md`), installments, investments, purchase-lists (named lists of things to buy together, each plannable into one month as a wishlist entry priced at the list total), purchase-wishlist, transactions. Application+presentation-only modules (by design): allowance, commitments, summary, health, profile (repositories but no entities), backup (daily `@Cron` DB snapshot → Supabase Storage; see `docs/BACKUP.md`), and the AI-backed set — anomalies, budget-recommendations, cashflow, categorize, chat, health-score, import, insights, receipts, review (monthly financial review). Their reads go through DAOs (`application/daos/` + `infrastructure/daos/`, see the DAO pattern below) or another module's exported repository token; their writes go through repositories (chat: `PROPOSED_ACTION_REPOSITORY`, memories, threads; profile: `PROFILE_REPOSITORY` + `AUTH_USERS` for the Supabase login). Only the backup snapshot and the profile export read `PrismaService` directly: they dump whole tables.

**Web feature registry** (`apps/web/src/features/`): allowance, anomalies, budget-groups, budget-recommendations, cashflow, categories, changelog, chat, commitments, credit-cards, feedback, funds, google-drive, guides (incl. `guides/tour/` coachmarks), health-score, import, insights, installments, investments, legal, marketing, notifications, onboarding, profile, projection (client-side savings projection from the trend, wishlist and goals; no API of its own), purchase-wishlist, review, transactions.

## Essential Commands

```bash
pnpm install                # Install all dependencies
pnpm db:generate            # Generate Prisma client (required after install, before build)
pnpm dev                    # Run web :3000 + api :3001 (turbo)
pnpm build                  # Build all packages and apps
pnpm lint                   # Type-check all workspaces (tsc --noEmit)
pnpm eslint                 # ESLint, strict type-checked (eslint.config.mjs; needs pnpm build first); CI fails on any finding
pnpm format                 # Prettier --write (CI runs pnpm format:check and fails on unformatted files)
pnpm depcruise              # Architecture rules in .dependency-cruiser.cjs (layers, PrismaService, AI SDK, feature imports, cycles); CI fails on any
pnpm test                   # All unit tests (Jest + Vitest; no coverage enforcement)
pnpm db:migrate             # Run Prisma migrations
pnpm db:studio              # Open Prisma Studio
docker compose up           # Full stack (db + migrate + api + web)

# Per-workspace
cd apps/api && pnpm test:cov            # Jest with 75% coverage gates
cd apps/web && pnpm test:coverage       # Vitest with coverage gates (81/75/75/84)
cd apps/web && npx playwright test      # E2E (starts dev server + mock Supabase itself)
cd apps/mobile && pnpm start            # Expo dev server (ios/android/web variants)
cd apps/mobile && pnpm test:coverage    # Mobile Vitest with 75% gates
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
   Use cases never inject `PrismaService`, in any module; the only exceptions are the two whole-table dumps, the backup snapshot and the profile export (plus the shared `OwnedRefsService` in `infrastructure/ownership/`, which checks that client-sent ids belong to the caller; see Known Technical Debt). Missing data access is a new repository method; rows another module owns come through that module's exported repository token (installments exports `INSTALLMENT_PURCHASE_REPOSITORY` and `INSTALLMENT_TRANSACTION_REPOSITORY` for the transactions module; categories exports `CATEGORY_REPOSITORY` for categorize, receipts and import; purchase-wishlist exports `PURCHASE_WISHLIST_REPOSITORY` for purchase-lists); a read that aggregates over tables no single repository owns, or needs a query-shaped row, gets a DAO (next item).
   **DAO (read side)**: a repository speaks the domain's language and owns the writes; a DAO speaks the database's language and only reads. Interface `I<Name>Dao` + `<NAME>_DAO = Symbol("I<Name>Dao")` in `application/daos/<name>.dao.interface.ts`; Prisma implementation `Prisma<Name>Dao` in `infrastructure/daos/prisma-<name>.dao.ts`, taking `PrismaUnitOfWork` and querying through `this.uow.client` like a repository. One DAO per use case or aggregate, never one per table; it returns plain read-model rows shaped for the query (Decimal → `Number()` inside the DAO, enum fields typed with the Prisma types from `@arcula/database`), never entities, and has no write method. Shared ledger math stays in `infrastructure/ledger/linked-rows.ts` and is called from the DAO with `this.uow.client`. Specs mock the DAO interface with `jest.fn()`; the where-clause assertions live in `prisma-<name>.dao.spec.ts`, built on `new PrismaUnitOfWork(db as any)`. Examples: `MONTHLY_SUMMARY_DAO`, `TREND_SUMMARY_DAO`, `MONTHLY_ALLOWANCE_DAO`, `FUND_SUMMARY_DAO`, `DRIVE_SHEET_DAO`.
   **Unit of work**: writes across several repository calls that must land together go in `await this.uow.run(async () => { ... })` (`@Inject(UNIT_OF_WORK)`). Every Prisma repository takes `PrismaUnitOfWork`, never `PrismaService`, and queries through `this.uow.client`, so it joins the open transaction; inside a repository use `this.uow.transaction(async (db) => ...)` for an interactive transaction and `this.uow.batch((db) => [...])` for independent writes (one round-trip on its own), never `$transaction` directly. Rewriting many rows with a different value each goes through one repository call, never a loop of updates in the use case (see `IInstallmentTransactionRepository.updateEach`, one `UPDATE ... FROM (VALUES ...)` via `Prisma.sql`; raw SQL must set `updated_at` itself). Nested `run` calls join the outer one. Specs fake it as `{ run: jest.fn((work) => work()) }`.
2. **Entity pattern**: classes with `private readonly props`, getters, `toPlain()`.
3. **Mapper pattern**: `export const XMapper = { toDomain: (raw): XEntity => … }` (an object, not a class of static methods); always convert `Decimal` with `Number(raw.amount)`. Prisma enums become `shared-types` enums through the typed maps in `infrastructure/prisma/enum-mapping.ts`, never an `as` cast.
4. **Zod validation** at the controller parameter level via `ZodValidationPipe`.
5. **Auth**: global `SupabaseAuthGuard` via `APP_GUARD`; `@Public()` for exceptions; `@CurrentUserId()` for the user id. Profile is auto-provisioned on first authenticated request.
6. **Global prefix** `/api`; rate limiting via `UserThrottlerGuard` (keyed per caller: a hash of the bearer token, else the IP; "short" 10/1s, "medium" 100/60s; some AI endpoints set a tighter `@Throttle`).
7. **User-facing AI endpoints take `?locale=`** (insights, review, cashflow, anomalies, chat, health-score, budget-recommendations) and answer in that language.

### AI Provider (apps/api/src/infrastructure/ai/)

All AI features go through `IAiProvider` (`AI_PROVIDER` symbol) — never import a vendor SDK or hardcode a model id in feature code. Roles: `fast` | `smart` | `vision`, models configured via `AI_MODEL_FAST/SMART/VISION` env vars. Methods: `complete()`, `completeWithTools()` (agentic loop, max 6 iterations — used by chat), `completeWithImage()` (receipts). `AiModule` binds a `CachingAiProvider` (in-memory, 6h TTL, 500 entries; chat/vision uncached) wrapping `AnthropicAiProvider`. Without `ANTHROPIC_API_KEY` the provider reports disabled (`isEnabled()` false) and its methods throw 503; most features check `isEnabled()` first and fall back to an empty or rule-based result (categorize, receipts, chat, anomalies, cashflow, budget-recommendations, health-score, import), so only insights and review answer 503. Prompt language comes from `languageName(locale)` in `infrastructure/i18n/locale.ts` (a missing or unknown `?locale=` means Brazilian Portuguese, the same default as `normalizeLocale`); a model answer that should be JSON goes through `parseModelJson` in `infrastructure/ai/model-json.ts` (strips code fences, returns `null` when unparseable). Don't re-declare either in a module.

### Frontend (Next.js) - Feature-based Architecture

Each feature under `apps/web/src/features/` has `api/` (React Query hooks), `components/`, `lib/` (pure helpers with colocated unit tests) and an `index.ts` barrel. Another feature imports it only through that barrel, or takes a hook straight from its `api/` folder when the barrel would close an import cycle (`pnpm depcruise` checks both, and fails on cycles); its `components/` and `lib/` are private. Keep one component per file (`<feature>-<part>.tsx`); the page-level list component holds state, data hooks and layout, and a dialog that owns a mutation is its own component taking `{ target, onClose }` (see `features/installments/` for the reference shape).

1. **React Query hooks**: query keys `["entity-name", filters]`; mutations invalidate related keys on success (mutating transactions must also invalidate `["summary"]`).
2. **API client** (`@/lib/api-client`): `get/post/patch/delete`, prepends `/api`, injects the Supabase Bearer token, throws `ApiError(message, status, requestId, errors)` capturing the `x-request-id` header (correlates with API logs/Sentry).
3. **i18n**: every user-facing string via next-intl — `useTranslations("ns")` in client components, `getTranslations` server-side. **Keys must be added to BOTH `messages/en.json` and `messages/pt-BR.json`** (`src/lib/messages-parity.test.ts` fails on a key present in only one). Locale: `locale` cookie, else Accept-Language, default pt-BR.
4. **Icons**: import from `@tabler/icons-react`, typically aliasing the `Icon`-prefixed export (`IconPlus as Plus`). Outline icons use the default 2px stroke; `stroke={2.5}` for a bolder one, the `IconXFilled` export for a solid one. An icon with no size class follows the text size (a `.tabler-icon` rule in `globals.css`), so give it `h-4 w-4`/`size-4` when it must not.
5. **Sidebar nav**: register new pages in the `navGroups` array in `src/components/layout/sidebar.tsx` (grouped Overview/Money/Plan/Setup; labels are `nav.*` i18n keys). `sidebar.tsx` holds the state and renders the three navigation surfaces (desktop rail, mobile drawer, mobile bottom nav) from `sidebar-nav.tsx`, `sidebar-nav-link.tsx`, `sidebar-account-menu.tsx` and `sidebar-bottom-nav.tsx`.
6. **Guides**: user-facing features get a guide entry in `features/guides/guide-content.ts` (help dialogs, `?guide=<key>` deep links, `/learn` hub) and optionally a coachmark tour step.
7. **"use client"** on interactive components; shadcn/ui primitives in `src/components/ui/` (incl. the shared icon `StatTile`, the icon-less `FigureTile`, `FieldError` for a form field's `<p id="…-error">`, and `AiCardShell`, the four-state header/skeleton/retry/empty shell every AI card renders its result slot inside); sortable tables use `useTableSort` from `src/lib/use-table-sort.ts` with the row shaping and comparators in the feature's `lib/`; `cn()` from `@/lib/utils` — it runs tailwind-merge, so a `text-*` size placed after `leading-*` silently drops the line height.
8. **Mutation errors**: the global `MutationCache.onError` in `components/providers/query-provider.tsx` toasts every failed mutation. Don't add `toast.error` in `onError` (two toasts for one failure); a mutation that shows its own, more specific message sets `meta: { suppressErrorToast: true }` in its hook. `await x.mutateAsync()` in an event handler goes in try/catch with an empty catch (`// The global mutation handler already showed the error.`) so the dialog stays open and nothing rejects unhandled — or use `mutate(..., { onSuccess })`.
9. **Client state**: `useState` by default. State several pages share goes in a zustand store in `src/lib/stores/`: the selected month (`useSelectedMonth()`; `MonthSelector` (`components/ui/month-selector.tsx`) takes no props, so never add a page-local `month` state), app-wide dialogs/commands (`useUiStore`: `openNewTransaction(type?)`, `requestMonthlyReview()`), and per-browser preferences (`createPersistedValue` + `usePersistedValue`; keep a pref's existing localStorage key and format). Never put server data in a store (React Query owns it) and never use `window` `CustomEvent`s to talk between components. Page-scoped callbacks go in a feature-local context (see `WishlistActionsProvider`). Inside one page: a page's dialogs are one `useDialogState<{ create: undefined; edit: X; … }>()` from `@/lib/use-dialog-state` (one modal at a time; never a `showCreate` flag plus an `editTarget`/`deleteTarget` per dialog). Give each dialog the handlers for its own kind, `onOpenChange={dialog.onOpenChange("edit")}` / `onClose={dialog.onClose("delete")}`, so a dialog whose request finishes late can't close the one opened since. A "Delete X?" confirmation renders `ConfirmDeleteDialog` (`components/ui`) and keeps only its mutation; related independent fields (tab, sort, view, search) are one `usePatchState({...})`; fields with rules between them (a tab change that resets filters, a wizard's steps, a chat's thread/messages/proposals) are a `useReducer` whose reducer is a pure, tested function in the feature's `lib/` (see `transaction-view.ts`, `import-wizard.ts`; the chat's `chatConversationReducer` lives in shared-utils because mobile uses it too). Tests: `__mocks__/zustand.ts` resets every store after each test; set state with `useXStore.setState(...)`.
10. **Forms**: React Hook Form + `zodResolver`, no casts. Auth and password forms share their schemas and error message helper in `src/lib/auth-forms.ts` (messages are i18n keys). A schema with `.default(...)` has different input and output types: type the form `useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>`.

### Mobile (apps/mobile)

Expo + expo-router; tab group `(app)/` plus stack screens. All React Query hooks live in `src/api/use-finances.ts`. Form screens keep their fields in one object via `useFormFields` (`src/lib/use-form-fields.ts`), with the initial values, `canSave` and payload builders as pure functions in `src/components/<screen>/<thing>-form.ts` (reference: `new-transaction/use-transaction-form.ts`; every `new-*`, contribution and category screen follows it). Shared screen plumbing: `FormScreen`/`TextField` in `components/ui.tsx`, `components/field-styles.ts` (`makeFieldStyles`), `components/delete-row-button.tsx` + `lib/confirm-delete.ts` (the one `Alert.alert` delete confirm), `lib/date-input.ts` (YYYY-MM-DD helpers), `lib/use-amount-edits.ts` + `lib/amount-edits.ts` (edit-amounts mode shared by movements and contributions), `lib/password-form.ts`. The i18n catalog is typed: `lib/messages/en.ts` defines `MessageKey`, `pt.ts` is `Record<MessageKey, string>`, so a missing or misspelled key fails `tsc`. Fire a mutation with `mutate(..., { onError: alertError })` (`alertError = useMutationErrorAlert()` from `lib/mutation-error.ts`) or `await mutateAsync` in try/catch with the error shown inline. Mobile has no global mutation error handler, by design: most form screens show their own error, so a global alert would show it twice. A bare `mutate(...)` fails silently and a bare `void x.mutateAsync(...)` rejects unhandled. Talks to the same API with `EXPO_PUBLIC_API_URL`; auth via `@supabase/supabase-js`. AI screens are generate-on-demand (`enabled: false` + `staleTime: Infinity`, refetch to generate) and hardcode pt-BR. Depends on shared-types + shared-utils only — **no shared-validators**. Own changelog in `src/lib/changelog-data.ts`. See `apps/mobile/AGENTS.md` for testing gotchas (react-native-web alias, Expo module stubs).

### Shared Packages

Import via workspace names: `@arcula/shared-types`, `shared-validators`, `shared-utils`, `database`. Never cross-package relative paths. shared-utils includes date math, pt-BR formatting (`formatCurrency`, `formatDate`, `round2`, `round4`, `signedPercent`), installment distribution, CDI/benchmark/XIRR calculations, CSV parsing, and the pure helpers web and mobile both render from: `realizedShare`, `isStale`/`STALE_DAYS`, `investedAmount`, `portfolioBreakdown`, `isSavingsBudget`, `assignedIdsFor`, `parseTags`, `chatConversationReducer`. A helper both apps need lives here, never in two feature folders.

## Database Schema

**20 models, 14 enums.** PostgreSQL 16 via Supabase. Full field-level detail in `docs/db-schema.md`.

**Enums:** `TransactionType` (EXPENSE, RECEIVABLE), `TransactionStatus` (PLANNED, PAID, RECEIVED, OVERDUE), `CategoryType`, `InvestmentType` (11 values incl. FII, ETF, CRYPTO, POUPANCA, PREVIDENCIA, COE), `MovementType` (APORTE, RESGATE, PROVENTO, MARCACAO), `Liquidity`, `BenchmarkType` (CDI, IPCA, PREFIXED, IBOV), `RecurrenceFrequency` (MONTHLY, YEARLY), `BudgetGroupSource` (CATEGORIES, INVESTMENTS, FUND_DEPOSITS), `FeedbackType` (FEEDBACK, SUPPORT, BUG), `ChatRole` (USER, ASSISTANT), `AssistantMemoryKind` (GOAL, PREFERENCE, FACT, CONSTRAINT), `ProposedActionStatus` (PENDING, EXECUTING, CONFIRMED, REJECTED, EXPIRED, FAILED), `DriveConnectionStatus` (ACTIVE, REVOKED).

**Models:**
- `Profile` (profiles) — id = Supabase auth UUID; `onboardedAt`; `deletionRequestedAt` (set while an account deletion is in progress: mark, delete the Supabase login, cascade; the hourly `CompletePendingDeletionsUseCase` sweep finishes one that stopped between steps); cascade-parent of everything.
- `Category` (categories) — icon/color; optional `budgetGroupId`.
- `BudgetGroup` (budget_groups) — standing default `monthlyTarget`, `sourceType`, position; groups categories/investments/funds.
- `BudgetGroupMonthlyTarget` (budget_group_monthly_targets) — sparse per-month override of a group's target, unique on `(budgetGroupId, month)` where `month` is `YYYY-MM`; the monthly summary resolves override-or-default. Needs its own RLS migration.
- `Transaction` (transactions) — core record; category required, optional creditCard/fund (SetNull) and installmentPurchase (Cascade); `recurringGroupId` + `recurrenceFrequency`, `tags String[]`. Also optional `investmentId` / `investmentMovementId` / `fundContributionId` (all Cascade): the row an investment's opening amount, an aporte/resgate, or a goal deposit wrote into the month (see the pitfall below).
- `CreditCard` (credit_cards) — brand, limit, closing/due day, color, icon.
- `InstallmentPurchase` (installment_purchases) — auto-generates child transactions; optional creditCard/fund; `isPlanned` for a purchase not yet made (the parcelas are generated identically, so every report answers "what if I buy this" — see the pitfall below).
- `Investment` (investments) — portfolio fields (currentValue, institution, maturity, liquidity, quantity/unitPrice `Decimal(18,8)`, benchmark), self-relation `parentId` for contributions, `isPlanned`.
- `InvestmentMovement` (investment_movements) — typed movements per investment.
- `Fund` (funds) — savings goal; target/deadline; `isPlanned`; self-relation for contributions; linked transactions/installments/wishlist items.
- `PurchaseWishlistItem` (**purchase_wishlist** — not `purchase_wishlist_items`) — price, plannedDate, `category` SHORT_TERM/LONG_TERM (the UI's "Term"), `tier` ESSENTIAL/QUALITY_OF_LIFE/LUXURY (the UI's "Category"), `paymentMethod` (PIX/CREDIT_CARD/DEBIT_CARD/BOLETO/CASH from `WISHLIST_PAYMENT_METHODS`, null = not decided) and `installments` (1..48, default 1) as a note on how it will be paid (scheduling and the fit math still use the full price), position, purchased/`purchasedAt`, optional fundId, optional `transactionId` (set when the item is scheduled as an expense), optional unique `purchaseListId` (Cascade: the purchase list this entry stands for; its price and title follow the list).
- `PurchaseList` (purchase_lists) — a named list of things to buy together (name, notes). Planned into one month as the `PurchaseWishlistItem` that points at it; the API re-prices that entry (and re-titles it on a rename) in the same unit of work as every list change.
- `PurchaseListItem` (purchase_list_items) — one line of a list: name, `unitPrice`, `quantity`, `bought`, store, link, notes, position; Cascade from its list.
- `Feedback` (feedback) — type, message, page/version/user-agent context.
- `ChatThread` (chat_threads) + `ChatMessage` (chat_messages) — saved assistant conversations; threads auto-titled from the first question, messages cascade from the thread.
- `AssistantMemory` (assistant_memories) — durable facts the assistant recalls between conversations; capped per user (oldest pruned), `sourceThreadId` null when the user wrote it by hand.
- `ProposedAction` (proposed_actions) — a database write the assistant wants to make, held until the user approves it by id. **RLS on this table is deliberately SELECT-only** (see below).
- `GoogleDriveConnection` (google_drive_connections) — one per user: Google email, AES-256-GCM-encrypted refresh token, Drive folder id, `autoSync`, `locale` of the sheet labels, `status` ACTIVE/REVOKED, `lastSyncedAt`/`lastError`, and `syncLockedUntil` (a conditional-update lock so a manual sync and the cron never write the same user at once). **RLS with no policies** (see below).
- `DriveMonthSheet` (drive_month_sheets) — one row per synced month, unique on `(userId, month)`: the spreadsheet id and the fingerprint of the rows it was written from. Belongs to its `connectionId` (Cascade), so disconnecting or switching Google account drops it, and a sync still running for the old connection can't save one. **RLS with no policies.**

**Conventions:** UUID PKs; `Decimal(12,2)` for money (`18,8` for quantity/unitPrice); `@map`/`@@map` snake_case; `createdAt`/`updatedAt` timestamps; Cascade from Profile, SetNull on optional relations. **Every new table needs its own RLS migration** (see existing migrations for the pattern) or Supabase flags it as publicly accessible.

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
- **Size is a signal.** A component file past ~300 lines, a component with more than ~8 `useState`, or a component that renders more than one view/dialog should be split before you add to it. Data files are exempt (changelog-data, guide-content, legal content, shared-types entities, the chat action registry), and so is `apps/mobile/src/api/use-finances.ts` by design.
- **Container and parts.** The page-level component holds state, data hooks and layout. Cards, rows, stat strips, views, filter bars and empty states are their own files. A dialog that owns a mutation is its own component taking `{ target, onClose }`.
- **Logic out of JSX.** Derivations (totals, filters, sorting, grouping, payloads, parsing) go in the feature's `lib/` as pure functions with unit tests. Search the feature's `lib/` and shared-utils before writing one: most "new" math already exists.
- **No copies.** If a helper or component is needed by two features, move it: `packages/shared-utils` when web, mobile or the API share it, `apps/web/src/components/ui` or `src/lib` when only the web does. Never paste it into the second feature.
- **Repetition becomes data.** Three or more near-identical buttons, tiles, tabs or options become a small component or an array you map over.
- **Related state together.** Many fields of one form go in one object, a reducer or a custom hook (see mobile `useTransactionForm`), not ten separate `useState` calls.
- **Readable lines.** One icon import per line (keep the `XIcon as X` aliases). Prettier wraps code at 100 columns; run `pnpm format` instead of wrapping by hand.
- **Comments move with their code.** When you extract or split, keep every comment that explains *why* next to the code it explains, word for word.
- **Refactors change no behavior.** Keep public exports, keep rendered text/classes/aria/i18n keys identical, let the existing tests pass unchanged, and list any bug you find instead of fixing it in the same change.

### Shipping user-facing web changes
- **Bump `apps/web/package.json` version and prepend a matching entry to `apps/web/src/features/changelog/changelog-data.ts`** (`{ version, date, items: [{ type: "added"|"improved"|"fixed", en, pt }] }`). The version reaches the client via `NEXT_PUBLIC_APP_VERSION` (injected by next.config.ts — never set manually).
- **The version follows what the release ships**, and `nextVersion()` in `changelog-data.ts` computes it — don't eyeball the entry above and add one:
  - any `added`/`improved` item → **minor** bump, patch reset: `0.3.1-beta.1` → `0.4.0-beta.1`
  - only `fixed` items → **patch** bump: `0.3.0-beta.1` → `0.3.1-beta.1`
  - the counter always restarts at `-beta.1`; the number carries the meaning, not the counter. `-beta` stays until public launch — `IS_BETA` reads it to render the Beta badge.
- `changelog-version.test.ts` enforces all of it: package version matches the newest entry, versions never repeat or walk back, and each bump matches the item types (from 2026-08-25 on). Reading the last line and adding one is how `0.2.52` stayed frozen for 21 straight releases.

## Environment Variables

```
# Supabase / DB
SUPABASE_URL=                    # API: auth guard verification
SUPABASE_SERVICE_ROLE_KEY=       # API: auth guard + account deletion (required)
DATABASE_URL=                    # Prisma pooled connection
DIRECT_URL=                      # Prisma direct connection (migrations)

# API
PORT= / API_PORT=                # Listen port (PORT wins; default 3001)
API_CORS_ORIGIN=                 # Comma-separated origins (default http://localhost:3000)
ANTHROPIC_API_KEY=               # Enables AI features (without it: empty/rule-based results; insights + review 503)
AI_MODEL_FAST= / AI_MODEL_SMART= / AI_MODEL_VISION=   # Per-role model overrides
SENTRY_DSN=                      # API Sentry (disabled if empty)
FEEDBACK_WEBHOOK_URL=            # Optional feedback forwarding
BACKUP_ADMIN_USER_IDS=           # Comma-separated user UUIDs allowed to POST /api/backup/run (unset = endpoint disabled)
BACKUP_ENCRYPTION_KEY=           # Optional 32-byte key (64-hex or base64); snapshots are AES-256-GCM encrypted when set
GOOGLE_CLIENT_ID= / GOOGLE_CLIENT_SECRET=             # Google OAuth web client for the Drive sync
GOOGLE_REDIRECT_URI=             # <web origin>/settings/google-drive/callback, exactly as registered in Google Cloud
GOOGLE_TOKEN_ENCRYPTION_KEY=     # 32-byte key (64-hex or base64): encrypts refresh tokens, signs the OAuth state. Drive sync is off (status `available: false`, other endpoints 503) unless all four are set
TRUST_PROXY_HOPS=                # Express trust-proxy hop count (default 1 for Railway; 0 disables)

# Web (public)
NEXT_PUBLIC_SUPABASE_URL= / NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_API_URL=             # Default http://localhost:3001
NEXT_PUBLIC_SENTRY_DSN=
NEXT_PUBLIC_POSTHOG_KEY= / NEXT_PUBLIC_POSTHOG_HOST=   # Analytics no-op without key
NEXT_PUBLIC_SITE_URL=            # Canonical/OG/sitemap origin

# Mobile
EXPO_PUBLIC_SUPABASE_URL= / EXPO_PUBLIC_SUPABASE_ANON_KEY= / EXPO_PUBLIC_API_URL=
```

## Adding a New Feature (Step-by-Step)

### Backend Module
1. Scaffold `apps/api/src/modules/<feature>/` per the 4-layer structure above (or application+presentation only for read-only/AI features).
2. Zod schema in `packages/shared-validators/src/<feature>.ts`, export from `index.ts`.
3. Types in `packages/shared-types/src/entities.ts`, export from `index.ts`.
4. Prisma model in `packages/database/prisma/schema.prisma`; `pnpm db:migrate` + `pnpm db:generate`; **add an RLS migration for the new table**.
5. Import the module in `apps/api/src/app.module.ts`.
6. Colocated `.spec.ts` per use case (mock the repository or DAO interface, never Prisma).

### Frontend Feature
1. `apps/web/src/features/<feature>/` with `api/use-<feature>.ts`, `components/`, `index.ts`.
2. Page under `apps/web/src/app/(dashboard)/<feature>/page.tsx`.
3. Sidebar `navGroups` entry + `nav.*` keys in **both** message catalogs.
4. All strings i18n'd in both `en.json` and `pt-BR.json`; guide entry in `features/guides/guide-content.ts` if user-facing.
5. Colocated `.test.tsx` files; version bump + changelog entry before shipping.
6. Consider the mobile app: shared-type changes ripple into `apps/mobile` (it has its own screens/hooks).

## Testing

| Framework | Scope | Location | Run |
|-----------|-------|----------|-----|
| Jest | API use cases (~200 spec files) | `apps/api/src/modules/**/*.spec.ts` | `pnpm test` / `pnpm test:cov` (apps/api) |
| Vitest | Web unit (~200 files) | `apps/web/src/**/*.test.{ts,tsx}` | `pnpm test` / `pnpm test:coverage` (apps/web) |
| Vitest | Mobile unit (~100 files) | `apps/mobile/src/**/*.test.{ts,tsx}` | `pnpm test:coverage` (apps/mobile) |
| Vitest | shared-utils (~15) + shared-validators (~15) | `packages/*/src/*.test.ts` | `pnpm test` (each package) |
| Playwright | E2E, ~170 tests / ~35 spec files | `apps/web/integration-tests/` | `npx playwright test` (apps/web) |
| Jest + Postgres | API raw SQL, rollbacks, races | `apps/api/test/integration/*.int-spec.ts` | `pnpm test:integration` (apps/api, needs `INTEGRATION_DATABASE_URL`) |

- **Coverage gates** (enforced only by the coverage commands, which CI runs for every workspace): api 75/75/75/75; web 81/75/75/84 (ratcheted — raise as gaps close, never lower); mobile and shared packages 75 across the board.
- **Backend tests** mock repository and DAO interfaces via `jest.fn()` (never Prisma, except inside a `prisma-*.repository.spec.ts` / `prisma-*.dao.spec.ts`, which fakes the client behind `new PrismaUnitOfWork(db as any)`). `as any` acceptable in test mocks only.
- **Every route that takes an id answers 404 for another user's id** and changes nothing: `test/integration/cross-user-access.int-spec.ts` proves it for each route against the real `AppModule`. Add a case when you add a route that takes an id (path or body).
- **API integration tests** run real repositories and use cases on a throwaway Postgres, for what a mock cannot prove: raw SQL (`updateEach`), unit-of-work rollbacks, conditional-update races (`raceOnLockedRow` holds the row lock until both requests wait on it). They truncate the database, so `test/integration/database.ts` refuses any URL that is not local with a name ending in `_test`. Add one when you write raw SQL or a rollback the use case depends on. Local run: see `apps/api/AGENTS.md`.
- **Web tests**: see the frontend conventions below; shared factories/stubs in `src/test-utils/`.
- **E2E** runs against a mock Supabase server — no Docker or real Supabase needed; not in CI. Follow the `/playwright-patterns` skill; two hard rules: manual `browser.newContext()` must pass `{ locale: 'en-US' }`, and never use loose `/add|new|create/i` button selectors (the sidebar's "Quick add"/"Add" match first).

### Frontend Test Conventions (Vitest)

**Global mocks** — `vitest.setup.ts` auto-mocks `zustand` (store reset), `next-themes`, `@/hooks/use-mobile`, `next-intl` (resolves keys against `messages/en.json`), the guides tour provider (`useTour`), and `@/lib/supabase/client`. Override per-test with `vi.mocked()`; opt out with `vi.unmock()`.

**Shared test utilities** (`src/test-utils/`):
- **Factories**: `makeCategory()`, `makeTransaction()`, `makeCreditCard()`, `makeFund()`, `makeInvestment()`, `makeInstallmentPurchase()`, `makeWishlistItem()`, `makeCdiYield()`, `makeMonthTrendItem()`, … — pass only overrides.
- **Query stubs**: `useQueryStub(data)`, `useQueryLoadingStub()`, `useQueryErrorStub(message)`; **mutation stub**: `useMutationStub()`.
- **Query wrapper**: `createQueryWrapper()` for `renderHook`.

**Assertion style** — jest-dom matchers (`toBeInTheDocument()`, `not.toBeInTheDocument()`).

**What stays inline**: `vi.mock()` calls (Vitest hoists them), including `vi.mock("@/lib/api-client", ...)` in hook tests and `vi.mock("@arcula/shared-utils", ...)` where formatCurrency varies by test. Mock shared-utils by spreading the real module (`async (importOriginal) => ({ ...(await importOriginal()), formatCurrency: ... })`) — a partial object mock turns every helper the code under test starts using later (e.g. `toUtcMonth`) into `undefined` and breaks unrelated tests. Factories/stubs/wrappers import from `@/test-utils`.

## CI Pipeline

GitHub Actions (`.github/workflows/ci.yml`), on push/PR to `master`:
1. **test** — install, `pnpm format:check` (Prettier), `prisma generate`, build shared packages, `pnpm depcruise` (architecture rules), run all unit suites with coverage gates (api, web, mobile, shared-utils, shared-validators).
2. **integration** — Postgres 16 service, `supabase-auth-stub.sql` (stand-ins for Supabase's `auth.uid()` and roles), `prisma migrate deploy`, a `prisma migrate diff --exit-code` drift check against `schema.prisma`, then the API integration suite. A migration that fails or drifts fails the run.
3. **build** (needs test) — `pnpm build` + `pnpm lint` + `pnpm eslint`.
A second workflow, **Security** (`.github/workflows/security.yml`, on push/PR and every Monday), runs gitleaks over the git history and `pnpm audit --audit-level high`, plus CodeQL once the repository is public. Ignored advisories and how to clear an audit finding: `docs/SECURITY-CHECKS.md`.

CI does **not** deploy (the Railway deploy job was removed on 2026-10-29). Railway's native GitHub integration watches a different repo than `origin`, so nothing deploys automatically: deploy by hand with the clean-worktree procedure in `RAILWAY_AUTO_DEPLOY.md`, which also has the domains and service ids. The API container runs `prisma migrate deploy` on startup.

## API Endpoints

All prefixed `/api`; all require auth except `GET /api/health` (`@Public()`).

| Method | Path | Controller | Notes |
|--------|------|------------|-------|
| GET | `/api/transactions` | transactions | `?month=YYYY-MM&type=&categoryId=&status=` |
| POST | `/api/transactions` | transactions | |
| POST | `/api/transactions/copy-month` | transactions | `{ fromMonth, toMonth }` — clones a month's rows as PLANNED standalone copies; skips duplicates and linked investment/goal rows |
| PATCH | `/api/transactions/status` | transactions | Bulk status change `{ items: [{ id, status }] }` (max 500), one request — e.g. paying a card bill. Skips parcelas of a planned purchase when marking PAID; 404 if any id is not the caller's |
| PATCH | `/api/transactions/:id` | transactions | `recurrenceFrequency: null` takes a series row out of its series; `recurrenceEndDate` on a series row only fills periods the series lacks; 400 when marking a planned purchase's parcela PAID |
| DELETE | `/api/transactions/recurring/:recurringGroupId` | transactions | Delete recurring group; 404 when the caller has no row in it |
| DELETE | `/api/transactions/:id` | transactions | |
| GET | `/api/categories` | categories | Seeds starter categories (in the `Accept-Language` locale) when the user has none; no filters |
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
| POST | `/api/receipts/scan` | receipts | AI vision (base64 image; 8mb JSON limit) |
| POST | `/api/import/preview` | import | AI CSV/statement column mapping |
| POST | `/api/import/commit` | import | Commit imported rows |
| POST | `/api/feedback` | feedback | Feedback/support/bug |
| POST | `/api/backup/run` | backup | Trigger a DB snapshot on demand (also runs daily via cron) |
| GET/PATCH/DELETE | `/api/profile` | profile | DELETE = account deletion (cascade + Supabase) |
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
- **Auth guard is global**: use `@Public()` for exceptions.
- **Query invalidation**: mutating transactions → also invalidate `["summary"]` (and any dependent AI cards).
- **Package imports**: workspace names only, never cross-package relative paths.
- **Prisma client generation**: run `pnpm db:generate` after `pnpm install` before building.
- **RLS**: forgetting the RLS migration on a new table gets it flagged as public by Supabase. **Exception: `proposed_actions` is SELECT-only by design** — its rows are queued writes, not user data, so granting the client INSERT/UPDATE would let the browser rewrite a payload or replay a confirmed action via PostgREST. Prisma connects as the owner and bypasses RLS, so the API is unaffected. Do not "fix" it to match the other tables. **Same for `google_drive_connections` and `drive_month_sheets`: RLS on, no policies, all grants revoked from `anon`/`authenticated`** — they hold a Google credential and sync state the browser never reads (the API reports the status itself).
- **Agent writes are propose-only**: the chat model can never write. Its `propose_*` tools record a PENDING `ProposedAction`; only `POST /api/chat/actions/:id/confirm` executes, after an atomic PENDING→EXECUTING claim. The model must never supply the summary or preview text — both are rendered server-side from the resolved payload in `application/proposals/action-registry.ts`, which is the only thing making "the user approved exactly this" true. Add new actions to that registry, never as a direct tool. The registry file contains a deliberate literal NUL byte (the separator in `fingerprintOf`): the Edit tool refuses the file, and any edit must keep that byte. Read tools live in `application/tools/read-tools.ts` and must stay read-only.
- **Turbo pipeline**: `lint` depends on `^build` — run `pnpm build` before `pnpm lint` after package changes.
- **Port conflicts**: kill stale processes on 3001 (API) and 3000 (web) before `pnpm dev`; a stale web dev server also breaks Playwright runs (it reuses the existing server).
- **AI features off**: without `ANTHROPIC_API_KEY`, AI features degrade by design (empty or rule-based results; insights and review 503) — don't "fix" it.
- **Wishlist table name**: `PurchaseWishlistItem` maps to `purchase_wishlist`, not `purchase_wishlist_items`.
- **`InstallmentPurchase.isPlanned` is deliberately NOT `Investment.isPlanned`**: a planned purchase's parcelas are ordinary `PLANNED` transactions and count in the summary, allowance, commitments and every other aggregate exactly like a real one — that's the point, they answer "what happens if I buy this". Don't add an `isPlanned` filter to transaction queries. The only rules are that nothing on a planned purchase is ever `PAID` (the bulk status endpoint skips such parcelas, `PATCH /transactions/:id` returns 400, and the web/mobile UIs hide mark-paid via `installmentIsPlanned` / `canMarkDone`), and that a purchase with paid parcelas can't go back to planned.
- **Parcela titles are denormalized** as `${title} (n/N)` (`application/installment-children.ts`, which also holds `splitPaid`, `repriceTail`, `renumberPatches`, `retitlePatches` — update, reschedule and bulk-delete all build their child patches from these). Renaming a purchase or changing its length has to re-title every child — `updateMany` can't do it, so it's a per-row update.
- **Pure math lives next to the use case, not inside `execute`**: recurring copies come from `recurrenceDates` in `transactions/application/recurrence.ts` (create and update share it; a series holds at most `maxCopies` rows including the first, and every copy starts `PLANNED`); the monthly summary aggregates in `summary/application/summary-aggregation.ts`; investment cost basis, return and XIRR cashflows in `investments/application/position-valuation.ts` (`InvestmentMapper.toDomain(raw, now)` takes the valuation date, so map with an arrow, not `records.map(InvestmentMapper.toDomain)`) and the portfolio totals in `portfolio-aggregation.ts`; CSV/statement parsing in `import/application/import-parsing.ts`. Chat's `ActionDeps` is assembled once in `chat.module.ts` behind the `ACTION_DEPS` token.
- **Recurring rows in forms**: a transaction is in a series when it has a `recurringGroupId`; older series rows can lack `recurrenceFrequency`. Edit forms (web and mobile) must open such a row as recurring — sending `recurrenceFrequency: null` on save takes it out of its series.
- **Investing and goal deposits write a linked transaction** (`infrastructure/ledger/linked-transactions.service.ts`): a new investment, an APORTE (expense) or RESGATE (income) movement, a goal's opening amount and every contribution each create one transaction in the same Prisma `$transaction`, filed under a per-user system category ("Investimentos"/"Cofrinhos", created on first use in the `?locale=` of the request, found again by any localized name). PROVENTO/MARCACAO write nothing. The link is a Cascade FK on the transaction; edits to the owning row sync it (amount, date, title, PLANNED↔PAID). Nothing was backfilled and nothing retro-creates: a pre-link movement only gains a transaction when an edit changes its type into a cash one. `Transaction.fundId` is a different thing — money *spent from* a goal — so never set it on a deposit. Consumers that already read investments/funds directly must skip these rows (both types — a resgate's income too) or they double count: use `infrastructure/ledger/linked-rows.ts` (`UNLINKED_TRANSACTION_WHERE`, `isLinkedTransaction`, `sumInvestedInRange`, `sumGoalDepositsInRange`) rather than re-deriving the filter — the trend, allowance and copy-month do. The monthly summary keeps the linked rows in its totals on purpose (the balance drops the way the account did), so the health score's savings rate adds `totalInvestments` and the month's goal deposits back to the balance.

## Known Technical Debt

- **`OwnedRefsService` reads `PrismaService` directly**, so its ownership checks run outside any open unit of work. Moving it onto `PrismaUnitOfWork` would make it join the caller's transaction.
- **E2E not in CI**: Playwright runs locally only.

## Custom Skills

Run with `/skill-name` in Claude Code:

- `/self-review` — Pre-PR review: a convention pass over this file, then what to hunt for beyond it (unnecessary code, nullability, money math, security, tests). It does not repeat this file; keep it that way.
- `/playwright-patterns` — Playwright E2E patterns, fixtures, page objects, and this repo's hard-won selector/locale rules.
