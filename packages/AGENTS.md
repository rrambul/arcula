# packages/ — Shared Packages

## OVERVIEW

4 shared packages. Consumers: `api` uses all 4; `web` uses shared-types, shared-utils, shared-validators; `mobile` uses shared-types and shared-utils only (no shared-validators). Every package resolves through its built `dist/` (`main`/`types` in package.json), so **after changing a package, rebuild it** (`pnpm build`, or `pnpm --filter @arcula/<name> build`) before an app's type-check or tests see the change. Turbo runs `^build` before `build`, `dev`, `lint` and `test`.

## PACKAGES

### database (`@arcula/database`)
- **Purpose**: Prisma schema + migrations + client re-export (`src/index.ts` re-exports `PrismaClient`, `Prisma` and every Prisma type). Backend-only.
- **Schema**: `prisma/schema.prisma` — 18 models, 14 enums, UUID PKs, `Decimal(12,2)` for money (`Decimal(18,8)` for investment quantity/unitPrice), `@db.Date` for date-only fields. Field-level detail and the ER diagram: `docs/db-schema.md`; model list in root `CLAUDE.md`.
- **Migrations**: `prisma/migrations/` (46). CI applies them to a fresh Postgres and fails on drift between the migrations and `schema.prisma` (`prisma migrate diff --exit-code`), so a schema change always ships with its migration.
- **Conventions**: snake_case DB columns via `@map()`, camelCase in code. Cascade deletes from Profile, SetNull on optional relations. `@@map()` for table names (`PurchaseWishlistItem` → `purchase_wishlist`).
- **RLS**: every new table needs its own row-level-security migration (see the `*enable_rls*` migrations) or Supabase flags it as public. Deliberate exceptions: `proposed_actions` is SELECT-only; `google_drive_connections` and `drive_month_sheets` have RLS on with no policies (root `CLAUDE.md` explains why — don't "fix" them).
- **Commands** (root): `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:studio`; `pnpm db:push` exists in this package only.

### shared-types (`@arcula/shared-types`)
- **Purpose**: TypeScript interfaces + enums shared between API, web and mobile.
- **Files**: `entities.ts` (47 exported interfaces/types), `enums.ts` (10 enums + `PROPOSED_ACTION_FIELD_KEYS`).
- **Enums**: TransactionType, TransactionStatus, CategoryType, RecurrenceFrequency, BudgetGroupSource, InvestmentType (11 values incl. FII/ETF/CRYPTO/POUPANCA/PREVIDENCIA/COE), MovementType (APORTE/RESGATE/PROVENTO/MARCACAO), Liquidity, BenchmarkType (CDI/IPCA/PREFIXED/IBOV), FeedbackType. The newer Prisma enums (chat role, memory kind, proposed-action status, Drive status) are string-literal unions in `entities.ts`, not enums here.
- **`PROPOSED_ACTION_FIELD_KEYS`**: every field key a chat proposal preview may use. The API renders previews with these keys and both clients translate them; both sides assert against this list, so add a key here first.
- **Interfaces cover**: DB entities plus API response shapes — MonthlySummary, BudgetGroupSummary, BudgetGroupMonthlyTarget, PlannedVsRealized, MonthlyAllowance, IncomeCommitment, FinancialReview, GoogleDriveStatus/GoogleDriveSyncResult, ChatThread/ChatThreadDetail, AssistantMemory, ProposedAction, and the AI payloads (SpendingInsights, CategorySuggestion, HealthScore, BudgetRecommendations, Anomaly/AnomaliesResult, ChatMessage/ChatResponse, CashflowForecast, ReceiptExtraction, ImportPreview/ImportCommitResult).
- **Key rule**: Interfaces may include computed fields not in DB (e.g. `totalAmount`, `spent`).
- **No dependencies** on other packages. No tests (types only).

### shared-validators (`@arcula/shared-validators`)
- **Purpose**: Zod schemas for API validation (BE) and form validation (web). Mobile does not use it.
- **Pattern**: One file per entity/feature, each with a colocated `.test.ts`. Export schema + inferred `...Input` type.
- **Files** (16): budget-group, categorize, category, chat, credit-card, feedback, fund, google-drive, import, installment-purchase, investment, limits, profile, purchase-wishlist, receipt, transaction.
- **`limits.ts`**: the shared bounds — `MAX_MONEY` (kept under what `Decimal(12,2)` holds, so sums of a few capped values still fit), `MAX_ID_LIST` (500, for assign/reorder lists), `MONTH_REGEX` (`YYYY-MM` with a real month). Use these instead of new literals.
- **Conventions**: `z.coerce.date()` for dates, UUID validation, positive numbers for amounts, partial schemas for updates, separate query schemas (e.g. `transactionQuerySchema`).
- **Depends on**: `shared-types` + `zod`.

### shared-utils (`@arcula/shared-utils`)
- **Purpose**: Pure logic shared across API, web and mobile. A helper two apps need lives here, never in two feature folders.
- **Files**:
  - `date.ts` — month ranges and parsing, `toUtcMonth`/`groupByUtcMonth`/`addUtcMonths` for date-only values (see the TZ pitfall in root `CLAUDE.md`), `getStatementPeriod` for credit-card cycles.
  - `format.ts` — `formatCurrency`/`formatDate`/`formatMonthDisplay`, `round2`/`round4`, `signedPercent`; currency is configurable via `setCurrencyConfig`/`localeForCurrency`, BRL/pt-BR default.
  - `constants.ts` — 13 bilingual default categories (8 expense + 5 receivable), resolved per locale via `getDefaultCategories(locale)`.
  - `installment.ts` — amount distribution, schedules, `installmentPreview`.
  - `csv.ts` — delimiter detection, parsing, installment detection, `toCsv`.
  - `cdi.ts` (CDI rate math), `xirr.ts` (`calculateXirr`), `benchmark.ts` (return accumulation/annualization, real return, % of benchmark).
  - `investment.ts` — `investedAmount`, `activeCostBasis`, `investmentTargetProgress`, `portfolioBreakdown`, `isStale`/`STALE_DAYS`.
  - `budget-target.ts` — `resolveBudgetTarget` (month override → share of income → standing target), shared by the allowance and the monthly summary.
  - `budget.ts` (`isSavingsBudget`, `assignedIdsFor`), `planned-vs-realized.ts` (`realizedShare`), `tags.ts` (`parseTags`), `category-icon.ts` (`resolveCategoryIcon`).
  - `chat-conversation.ts` — `chatConversationReducer` + `NEW_CONVERSATION`, the chat thread/messages/proposals state both clients drive.
- **Depends on**: `shared-types`.
- **Tests**: Vitest, colocated `.test.ts` files (one per source file).

## CONVENTIONS

- All packages export via `src/index.ts` barrel — a new helper is not importable until it is exported there.
- All packages build to `dist/` via `tsc`.
- Import as `@arcula/<package-name>`. Never relative cross-package paths.
- Packages must build before apps can lint (Turbo `^build` dependency).
- shared-utils and shared-validators gate coverage at 75% on statements/branches/functions/lines (`vitest.config.ts` thresholds; CI runs `test:coverage` for both); database and shared-types have no test suites.
