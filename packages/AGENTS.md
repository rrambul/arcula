# packages/ — Shared Packages

## OVERVIEW

4 shared packages. Consumers: `api` uses all 4; `web` uses shared-types, shared-utils, shared-validators. Every package resolves through its built `dist/` (`main`/`types` in package.json), so **after changing a package, rebuild it** (`pnpm build`, or `pnpm --filter @arcula/<name> build`) before an app's type-check or tests see the change. Turbo runs `^build` before `build`, `dev`, `lint` and `test`.

## PACKAGES

### database (`@arcula/database`)
- **Purpose**: Prisma schema + migrations + client re-export (`src/index.ts` re-exports `PrismaClient`, `Prisma` and every Prisma type). Backend-only.
- **Schema**: `prisma/schema.prisma` — 24 models, 15 enums, UUID PKs, `Decimal(12,2)` for money (`Decimal(18,8)` for investment quantity/unitPrice), `@db.Date` for date-only fields. Field-level detail and the ER diagram: `docs/db-schema.md`; model list in root `CLAUDE.md`.
- **Migrations**: `prisma/migrations/` holds one baseline (`20261220000000_baseline`), the squash of Fortuna's history at the fork. A schema change adds a migration on top of it (`pnpm db:migrate`). CI applies them to a fresh Postgres and fails on drift between the migrations and `schema.prisma` (`prisma migrate diff --exit-code`), so a schema change always ships with its migration. The API container runs `prisma migrate deploy` on start and stops if it fails.
- **Conventions**: snake_case DB columns via `@map()`, camelCase in code. Cascade deletes from User to Profile and from Profile to every user-owned table, SetNull on optional relations. `@@map()` for table names (`PurchaseWishlistItem` → `purchase_wishlist`).
- **No RLS**: the database is plain Postgres that only the API reaches, as the table owner. User isolation is the API's `userId` filters, proven per route by `apps/api/test/integration/cross-user-access.int-spec.ts`. A new user-owned table gets a `userId` relation to `Profile` with `onDelete: Cascade`, so deleting the `users` row removes it.
- **Commands** (root): `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:studio`; `pnpm db:push` exists in this package only.

### shared-types (`@arcula/shared-types`)
- **Purpose**: TypeScript interfaces + enums shared between the API and the web.
- **Files**: `entities.ts` (~50 exported interfaces/types), `auth.ts` (9: `AuthUser`, `AuthSession`, `AuthStatus`, `SessionInfo`, `ManagedUser`, `InviteInfo`, `CreatedInvite`, `ResetLink`, `InstanceSettingsInfo`), `enums.ts` (11 enums + `PROPOSED_ACTION_FIELD_KEYS` + `WISHLIST_PAYMENT_METHODS`).
- **Enums**: TransactionType, TransactionStatus, CategoryType, RecurrenceFrequency, BudgetGroupSource, InvestmentType (11 values incl. FII/ETF/CRYPTO/POUPANCA/PREVIDENCIA/COE), MovementType (APORTE/RESGATE/PROVENTO/MARCACAO), Liquidity, UserRole (ADMIN/MEMBER), SignupMode (INVITE_ONLY/OPEN), BenchmarkType (CDI/IPCA/PREFIXED/IBOV). The other Prisma enums (chat role, memory kind, proposed-action status, Drive status) are string-literal unions in `entities.ts`, not enums here.
- **`PROPOSED_ACTION_FIELD_KEYS`**: every field key a chat proposal preview may use. The API renders previews with these keys and the web translates them; both sides assert against this list, so add a key here first.
- **Interfaces cover**: DB entities plus API response shapes — MonthlySummary, BudgetGroupSummary, BudgetGroupMonthlyTarget, PlannedVsRealized, MonthlyAllowance, IncomeCommitment, FinancialReview, GoogleDriveStatus/GoogleDriveSyncResult, ChatThread/ChatThreadDetail, AssistantMemory, ProposedAction, the auth shapes above, and the AI payloads (SpendingInsights, CategorySuggestion, HealthScore, BudgetRecommendations, Anomaly/AnomaliesResult, ChatMessage/ChatResponse, CashflowForecast, ReceiptExtraction, ImportPreview/ImportCommitResult).
- **Key rule**: Interfaces may include computed fields not in DB (e.g. `totalAmount`, `spent`).
- **No dependencies** on other packages. No tests (types only).

### shared-validators (`@arcula/shared-validators`)
- **Purpose**: Zod schemas for API validation (BE) and form validation (web).
- **Pattern**: One file per entity/feature, each with a colocated `.test.ts`. Export schema + inferred `...Input` type.
- **Files** (17): auth, budget-group, categorize, category, chat, credit-card, fund, google-drive, import, installment-purchase, investment, limits, profile, purchase-list, purchase-wishlist, receipt, transaction.
- **`auth.ts`**: `emailSchema` (trimmed, lowercase, max 320), `passwordSchema` (`PASSWORD_MIN_LENGTH` 8 to `PASSWORD_MAX_LENGTH` 256), and the login, setup, signup, change-password, reset request/confirm, managed-user, invite and instance-settings schemas.
- **`limits.ts`**: the shared bounds — `MAX_MONEY` (kept under what `Decimal(12,2)` holds, so sums of a few capped values still fit), `MAX_ID_LIST` (500, for assign/reorder lists), `MONTH_REGEX` (`YYYY-MM` with a real month). Use these instead of new literals.
- **Conventions**: `z.coerce.date()` for dates, UUID validation, positive numbers for amounts, partial schemas for updates, separate query schemas (e.g. `transactionQuerySchema`).
- **Depends on**: `shared-types` + `zod`.

### shared-utils (`@arcula/shared-utils`)
- **Purpose**: Pure logic shared by the API and the web. A helper both need lives here, never in two places.
- **Files**:
  - `date.ts` — month ranges and parsing, `toUtcMonth`/`groupByUtcMonth`/`addUtcMonths` for date-only values (see the TZ pitfall in root `CLAUDE.md`), `getStatementPeriod` for credit-card cycles.
  - `format.ts` — `formatCurrency`/`formatDate`/`formatMonthDisplay`, `round2`/`round4`, `signedPercent`; currency is configurable via `setCurrencyConfig`/`localeForCurrency`, BRL/pt-BR default.
  - `constants.ts` — 13 bilingual default categories (8 expense + 5 receivable), resolved per locale via `getDefaultCategories(locale)`.
  - `system-category.ts` — `SYSTEM_CATEGORY_NAMES`: the names and types of the categories the API files linked transactions under (investments, withdrawals, goal deposits), so the ledger finds them again and the web marks them as automatic.
  - `installment.ts` — amount distribution, schedules, `installmentPreview`.
  - `csv.ts` — delimiter detection, parsing, installment detection, `toCsv`.
  - `cdi.ts` (CDI rate math), `xirr.ts` (`calculateXirr`), `benchmark.ts` (return accumulation/annualization, real return, % of benchmark).
  - `investment.ts` — `investedAmount`, `activeCostBasis`, `investmentTargetProgress`, `portfolioBreakdown`, `isStale`/`STALE_DAYS`.
  - `budget-target.ts` — `resolveBudgetTarget` (month override → share of income → standing target), shared by the allowance and the monthly summary.
  - `budget.ts` (`isSavingsBudget`, `assignedIdsFor`), `planned-vs-realized.ts` (`realizedShare`), `tags.ts` (`parseTags`), `category-icon.ts` (`resolveCategoryIcon`).
  - `chat-conversation.ts` — `chatConversationReducer` + `NEW_CONVERSATION`, the chat thread/messages/proposals state the web chat drives.
- **Depends on**: `shared-types`.
- **Tests**: Vitest, colocated `.test.ts` files (one per source file).
- **Mutation tests**: `stryker.config.mjs` (`pnpm test:mutation`, in CI) mutates `installment.ts`, `cdi.ts`, `format.ts`, `investment.ts` and `budget.ts` and fails below a score of 80.

## CONVENTIONS

- All packages export via `src/index.ts` barrel — a new helper is not importable until it is exported there.
- All packages build to `dist/` via `tsc`.
- Import as `@arcula/<package-name>`. Never relative cross-package paths.
- Packages must build before apps can lint (Turbo `^build` dependency).
- shared-utils and shared-validators gate coverage at 75% on statements/branches/functions/lines (`vitest.config.ts` thresholds; CI runs `test:coverage` for both); database and shared-types have no test suites.
