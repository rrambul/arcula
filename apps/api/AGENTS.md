# apps/api — NestJS Backend (DDD/Clean Architecture)

## OVERVIEW

NestJS 11 REST API on port 3001 (env `PORT`/`API_PORT`), global prefix `/api`. 27 modules. CRUD modules follow 4-layer DDD (domain → application → infrastructure → presentation); read-only aggregation and AI modules intentionally run thinner (see MODULES). Auth is global via Supabase JWT; rate limiting is global via `UserThrottlerGuard` ("short" 10 req/s, "medium" 100 req/min, bucketed per caller — see INFRASTRUCTURE). Structured logging via nestjs-pino; errors go to Sentry (`instrument.ts`, enabled when `SENTRY_DSN` is set). Background jobs run on `@nestjs/schedule` (see CRON JOBS).

Root `CLAUDE.md` holds the cross-cutting rules (repository/DAO/unit-of-work patterns, linked ledger transactions, propose-only chat writes, RLS exceptions). This file adds what you need inside `apps/api`.

## MODULE TEMPLATE

```
modules/<name>/
├── domain/
│   ├── entities/<name>.entity.ts       # Props interface, private fields, getters, toPlain()
│   └── repositories/<name>.repository.interface.ts  # Interface + Symbol token
├── application/
│   ├── commands/                       # Create, Update, Delete use cases + .spec.ts
│   ├── queries/                        # List, Get use cases + .spec.ts
│   └── daos/<name>.dao.interface.ts    # Read-side DAO interface + Symbol token (when needed)
├── infrastructure/
│   ├── repositories/prisma-<name>.repository.ts  # Implements interface, uses Mapper
│   ├── daos/prisma-<name>.dao.ts                 # Read-only Prisma DAO
│   ├── mappers/<name>.mapper.ts                  # Static toDomain(), Decimal→number
│   └── services/                                 # External APIs (e.g. BcbCdiService)
├── presentation/
│   └── controllers/<name>.controller.ts          # REST, @CurrentUserId, ZodValidationPipe
└── <name>.module.ts                    # Wires Symbol→PrismaRepo, registers use cases
```

Exceptions: `health` and `purchase-wishlist` keep the controller directly under `presentation/` (no `controllers/` subdir); `backup` is flat (controller, service, snapshot crypto and the restore core side by side in the module folder).

## WHERE TO LOOK

| Task | Location | Notes |
|------|----------|-------|
| New module | Copy any full module, rename | Follow template exactly; import it in `app.module.ts` |
| Add use case | `application/commands/` or `queries/` | One class per file, inject repo via Symbol |
| Change DB mapping | `infrastructure/mappers/` | Always `Number(raw.decimalField)` |
| Add external service | `infrastructure/services/` | See `BcbCdiService` (investments) or `google-apis-drive.gateway.ts` (google-drive) |
| Call the LLM | Inject `AI_PROVIDER` | `src/infrastructure/ai/` — see AI PROVIDER below |
| Locale of an AI answer or system category | `src/infrastructure/i18n/locale.ts` | `normalizeLocale`, `languageName`, `isPortuguese`; default `pt-BR` |
| Parse JSON from a model answer | `src/infrastructure/ai/model-json.ts` | `parseModelJson` strips code fences, returns `null` when unparseable |
| Check a client-sent reference id | `src/infrastructure/ownership/owned-refs.service.ts` | `OwnedRefsService.assertCategory/CreditCard/Fund/Transaction/InstallmentPurchase` (+ plural list variants); 404 for an id the user doesn't own |
| Auth bypass | Controller method | Add `@Public()` decorator |
| Validation | Controller `@Body()`/`@Query()` | `new ZodValidationPipe(schema)` |
| Global HTTP middleware | `src/app.setup.ts` | helmet, compression, CORS, 8 MB JSON limit (receipt uploads), `trust proxy` from `TRUST_PROXY_HOPS` |
| Exception handling | `src/infrastructure/filters/` | `AllExceptionsFilter`, bound via `APP_FILTER` in `LoggingModule` |
| Request logging | `src/infrastructure/logging/` | pino + `RequestIdMiddleware`; `x-request-id` exposed; auth header redacted |
| Sum transactions next to investments/goals | `src/infrastructure/ledger/linked-rows.ts` | `UNLINKED_TRANSACTION_WHERE`, `sumInvestedInRange`, `sumGoalDepositsInRange` — skip the rows investing and goal deposits write, or you count them twice (CLAUDE.md pitfall) |
| Write the linked transaction of an investment/goal deposit | `src/infrastructure/ledger/linked-transactions.service.ts` | Takes the surrounding transaction's client; `WriteOptions.locale` names the language of the system category it creates on first use |
| Encrypt data at rest | `src/infrastructure/crypto/aes-gcm.ts` | AES-256-GCM + `parseAes256Key` (64-hex or base64; throws on a malformed key). Used by backup snapshots and Drive refresh tokens |
| Chat tools and prompt | `src/modules/chat/application/` | `tools/read-tools.ts` (read-only, over `CHAT_READ_DAO`), `system-prompt.ts`, `conversation.ts`; writes only via `proposals/action-registry.ts`, whose lookups go through `ActionDeps.lookups` (`PROPOSAL_LOOKUP_DAO`) |
| Restore a backup snapshot | `scripts/restore-snapshot.ts` (CLI) + `src/modules/backup/restore-snapshot.ts` (tested core) | See `docs/BACKUP.md` |

## CONVENTIONS

- **Use case size**: a use case orchestrates. Tool definitions, prompt builders, query helpers and pure transforms go in their own files next to it, with specs (see `modules/chat/application/`, `transactions/application/recurrence.ts`, `installments/application/installment-children.ts`). Shared query logic goes in `src/infrastructure/` (e.g. `ledger/linked-rows.ts`), not copied between modules.
- **Entity immutability**: Props are `private readonly`. Exceptions: `categories` and `budget-groups` entities have a mutable `update()`.
- **Repository injection**: Symbol tokens (`TRANSACTION_REPOSITORY`), never class-based injection.
- **No PrismaService in use cases, in any module**: add a repository method, use another module's exported repository token (`CATEGORY_REPOSITORY`, `CREDIT_CARD_REPOSITORY`, `TRANSACTION_REPOSITORY`, ...), or add a DAO for a cross-table or query-shaped read: `I<Name>Dao` + `<NAME>_DAO` in `application/daos/<name>.dao.interface.ts`, `Prisma<Name>Dao` in `infrastructure/daos/prisma-<name>.dao.ts` (injects `PrismaUnitOfWork`, reads through `uow.client`, converts Decimals, returns plain rows, never writes). One DAO per use case/aggregate, not per table; its spec fakes the client behind `new PrismaUnitOfWork(db as any)` and the use-case spec mocks the interface. Only the backup snapshot and the profile export read `PrismaService` directly (whole-table dumps). Multi-step writes go in `uow.run(...)` (`UNIT_OF_WORK`). Prisma repositories inject `PrismaUnitOfWork` (not `PrismaService`) and query through `uow.client`, `uow.transaction(db => ...)` or `uow.batch(db => [...])`, so every repository joins an open unit of work.
- **Reference ids are checked before a write stores them**: create/update use cases that accept a `categoryId`, `creditCardId`, `fundId`, `transactionId` or id list call `OwnedRefsService` first (transactions, installments, funds, budget-groups, purchase-wishlist, import do). `OwnershipModule` and `LedgerModule` are `@Global()`, but feature modules still import them explicitly so they compile in isolation.
- **Mapper rule**: Always convert `Decimal` → `Number()`. Never return raw Prisma types from domain.
- **Use case naming**: `Create<Name>UseCase`, `List<Name>UseCase`, etc.
- **Controller decorators**: `@CurrentUserId()` for auth, `ParseUUIDPipe` for ID params.
- **User-facing AI endpoints take `?locale=`** (insights, cashflow, anomalies, chat, health-score, budget-recommendations, review): passed through to the use case; the model is told to answer in that language (pt-BR default product locale). Structured-output AI endpoints (categorize, receipts/scan, import) take no locale param.
- **Test pattern**: `.spec.ts` colocated with use cases. Mock repos and DAOs via `jest.fn()`. `as any` acceptable in mocks only. Jest coverage gated at 75% on statements/branches/functions/lines (`jest.config.js`; `main.ts`, `instrument.ts` and `*.module.ts` excluded).
- **Lint** (`pnpm lint`) type-checks `src/` and the integration suite (`test/tsconfig.json`).
- **Integration tests** (`test/integration/*.int-spec.ts`, `jest.integration.config.js`): real repositories on a throwaway Postgres, for raw SQL, rollbacks and races (current suites: chat repositories, cross-user access, delete-account, google-drive repositories, installment repositories, unit of work). CI runs them in the `integration` job. Locally:
  ```bash
  docker run --rm -d --name arcula-int-test -e POSTGRES_PASSWORD=pw -e POSTGRES_DB=arcula_test -p 55433:5432 postgres:16-alpine
  export INTEGRATION_DATABASE_URL=postgresql://postgres:pw@127.0.0.1:55433/arcula_test
  (cd ../../packages/database && npx prisma db execute --url $INTEGRATION_DATABASE_URL --file ../../apps/api/test/integration/supabase-auth-stub.sql \
    && DATABASE_URL=$INTEGRATION_DATABASE_URL DIRECT_URL=$INTEGRATION_DATABASE_URL npx prisma migrate deploy)
  pnpm test:integration
  docker stop arcula-int-test
  ```
  `cross-user-access.int-spec.ts` boots the whole `AppModule` (auth swapped for a header guard, outside services blanked, crons stopped) and checks that every route taking an id answers 404 to another user and leaves the owner's rows unchanged. A new route that takes an id, in the path or the body, gets a case there.
  The stub stands in for Supabase's `auth.uid()` and roles, which the RLS migrations need, so the suite runs on the real migrations. The suite truncates every table, so it refuses a URL that is not local or whose database name does not end in `_test`.

## MODULES

Full DDD (entity, repository interface, Prisma repo + mapper, controller):

| Module | Notes |
|--------|-------|
| budget-groups | Entity has mutable `update()`. Assign categories/investments/funds sub-routes; per-month target overrides (`BudgetGroupMonthlyTarget`: list/set/delete use cases) |
| categories | Exports `CATEGORY_REPOSITORY` (categorize, receipts and import read categories through it), `SeedDefaultCategoriesUseCase` (locale-aware defaults), `CreateCategoryUseCase` (chat). Entity has mutable `update()` |
| chat | Entities + repositories for threads (`CHAT_THREAD_REPOSITORY`), memories (`ASSISTANT_MEMORY_REPOSITORY`) and proposed actions (`PROPOSED_ACTION_REPOSITORY`); reads via `CHAT_READ_DAO` (read tools) and `PROPOSAL_LOOKUP_DAO` (the action registry's name→id lookups and previews). Imports SummaryModule plus the transactions, categories, funds and purchase-wishlist modules: a confirmed action runs their write use cases. `ActionDeps` assembled once in `chat.module.ts` behind `ACTION_DEPS` |
| credit-cards | Exports `CREDIT_CARD_REPOSITORY` (the `import` module imports it rather than re-binding the token) |
| feedback | Commands only (create); no queries |
| funds | Fund tracking with contributions (child fund rows). `FUND_SUMMARY_DAO` for the month summary. Exports `CreateFundUseCase` (chat) |
| google-drive | One-way sync of transactions to one Google spreadsheet per month. `DRIVE_CONNECTION_REPOSITORY`, `DRIVE_MONTH_SHEET_REPOSITORY`, `DRIVE_SHEET_DAO` (rows + per-month fingerprints), `GOOGLE_DRIVE_GATEWAY` (Google REST over fetch), `DRIVE_SECRETS`/`DriveCipher` (refresh tokens + OAuth state). Exports `DisconnectDriveUseCase` for account deletion. See `docs/GOOGLE-DRIVE-SYNC.md` |
| installments | Entity has computed `installmentAmount`. Two repositories: the purchase and its parcelas (`INSTALLMENT_TRANSACTION_REPOSITORY`). Create, update, confirm (planned → real), reschedule, bulk-update and bulk-delete parcelas; child patches built in `application/installment-children.ts`. Exports both tokens and `DeleteInstallmentPurchaseUseCase` |
| investments | `BcbCdiService` (external BCB rate API), movements/contributions, summary endpoint. Valuation math in `application/position-valuation.ts`, totals in `portfolio-aggregation.ts` |
| purchase-lists | A list entity holding its items, one repository (`PURCHASE_LIST_REPOSITORY`; reads include the items and the linked wishlist entry). `POST /:id/plan` creates the list's one wishlist entry; `PurchaseListSync` (`application/purchase-list-sync.ts`) re-prices it, and re-titles it on a rename, inside the unit of work of every list write. Totals in `application/list-totals.ts`. Imports PurchaseWishlistModule for `PURCHASE_WISHLIST_REPOSITORY` |
| purchase-wishlist | Term/tier/reorder, plus `POST /:id/schedule` (links the item to an existing transaction or creates a planned expense, via TransactionsModule). PATCH refuses a new `price` on an entry that stands for a purchase list (`purchaseListId`). Controller directly under `presentation/`. Exports `CreatePurchaseWishlistItemUseCase` (chat) and `PURCHASE_WISHLIST_REPOSITORY` (purchase-lists) |
| transactions | Exports `TRANSACTION_REPOSITORY` and the create/update/delete use cases. Recurring groups (`application/recurrence.ts`), bulk status (`PATCH /status`), `POST /copy-month` |

Thinner by design (no entities). Their reads go through `application/daos/` + `infrastructure/daos/`, or `SummaryModule` use cases:

| Module | Depends on | Notes |
|--------|-----------|-------|
| summary | `MONTHLY_SUMMARY_DAO`, `TREND_SUMMARY_DAO` | Read-only aggregation (`summary-aggregation.ts`, `trend-aggregation.ts`). Exports `GetMonthlySummaryUseCase`, `GetTrendSummaryUseCase` |
| allowance | `MONTHLY_ALLOWANCE_DAO` | Pay-yourself-first allowance, one month or a batch of months |
| commitments | `INCOME_COMMITMENT_DAO` | `GET /commitments`: share of each upcoming month's income locked into parcelas and recurring bills |
| profile | `PROFILE_REPOSITORY` + `AUTH_USERS` (Supabase login) + PrismaService (export) + GoogleDriveModule | Get/update/export/delete-account use cases; delete-account marks the profile, deletes the login, then cascades; `CompletePendingDeletionsUseCase` finishes one that stopped between steps |
| backup | PrismaService | `BackupService` dumps every table to Supabase Storage (AES-256-GCM when `BACKUP_ENCRYPTION_KEY` is set); `POST /backup/run` for `BACKUP_ADMIN_USER_IDS`. See `docs/BACKUP.md` |
| anomalies | `ANOMALY_DAO` + AI | Statistical candidates first, AI refines |
| budget-recommendations | SummaryModule + AI | |
| cashflow | SummaryModule + AI | `GET /cashflow-forecast` |
| categorize | `CATEGORY_REPOSITORY` + AI | |
| health-score | SummaryModule + `HEALTH_SCORE_DAO` + AI | Deterministic score + AI narrative |
| review | SummaryModule + `FINANCIAL_REVIEW_DAO` + AI | `GET /review`: six-month financial review (analysis, predictions, optimizations, watchouts) |
| import | `CATEGORY_REPOSITORY` + `IMPORT_PREVIEW_DAO` (preview) + credit-card, installment and transaction repositories + AI | `POST /import/preview`, `POST /import/commit` (one unit of work, three bulk writes planned by `application/import-writes.ts`); parsing in `application/import-parsing.ts` |
| insights | SummaryModule + AI | |
| receipts | `CATEGORY_REPOSITORY` + AI | `POST /receipts/scan` (base64 image body — hence 8 MB JSON limit) |
| health | — | Controller only. `@Public()`. Intentional |

## CRON JOBS

`ScheduleModule.forRoot()` in `app.module.ts`. Every job runs in each API instance:

| Schedule | Where | Does |
|----------|-------|------|
| `0 5 * * *` (05:00 UTC) | `backup/backup.service.ts` | Daily DB snapshot |
| `*/10 * * * *` | `google-drive/.../auto-sync-drive.use-case.ts` | Drive sync for users with `autoSync` (per-user lock: `syncLockedUntil`) |
| `7 * * * *` | `chat/application/proposals/proposal.service.ts` | Sweeps stale proposed actions so they never come back as confirmable cards |
| `37 * * * *` | `profile/.../complete-pending-deletions.use-case.ts` | Finishes account deletions that stopped between steps |

## AI PROVIDER (`src/infrastructure/ai/`)

Role-based, config-swappable — feature code never touches a vendor SDK or model ID:

- **`IAiProvider` + `AI_PROVIDER` Symbol** (`ai-provider.interface.ts`): `complete()` (single-shot), `completeWithTools()` (agentic tool-use loop, default max 6 iterations), `completeWithImage()` (vision), `isEnabled()`.
- **Roles, not models**: use cases request `role: "fast" | "smart" | "vision"`. `AnthropicAiProvider` resolves roles via env `AI_MODEL_FAST` / `AI_MODEL_SMART` / `AI_MODEL_VISION` (defaults: fast → `claude-haiku-4-5`, smart/vision → `claude-sonnet-4-6`). Swapping vendors = new `IAiProvider` adapter bound to the token in `ai.module.ts`.
- **`CachingAiProvider`** decorates the real provider: memoizes `complete()` by input hash (6 h TTL, 500 entries) so unchanged data doesn't re-call the model. Tool-use and vision pass through uncached.
- **Prompt caching**: system prompts get an ephemeral `cache_control` breakpoint by default (`cacheSystem`).
- **Disabled gracefully**: without `ANTHROPIC_API_KEY`, `isEnabled()` is false and calls throw `ServiceUnavailableException` (503).

Role usage: `categorize`, `anomalies` (statistical candidates first, AI refines), chat memory extraction → fast; `insights`, `cashflow`, `health-score`, `budget-recommendations`, `review`, `chat` → smart; `receipts` → vision; `import` preview → smart (column mapping) + fast (row categorization). `chat` uses `completeWithTools` with the read tools `get_monthly_summary`, `query_transactions`, `list_categories`, `query_wishlist`, plus one `propose_<kind>` tool per action in the registry (generated in `answer-chat.use-case.ts`; they only record a PENDING `ProposedAction`).

## INFRASTRUCTURE (`src/infrastructure/`)

| Dir | Contents |
|-----|----------|
| `ai/` | Swappable AI provider (see above) + `model-json.ts` |
| `auth/` | `SupabaseAuthGuard` bound globally via `APP_GUARD` in `@Global()` `AuthModule`; verifies the token locally with `getClaims` and caches the result by token hash (never past the token's expiry); auto-upserts Profile on first authenticated request (with in-memory recency cache); `@Public()`, `@CurrentUserId()` |
| `crypto/` | `aes-gcm.ts`: AES-256-GCM encrypt/decrypt + `parseAes256Key` |
| `filters/` | `AllExceptionsFilter` (registered via `APP_FILTER` in `LoggingModule`) |
| `i18n/` | `locale.ts`: `AppLocale`, `DEFAULT_LOCALE` (`pt-BR`), `normalizeLocale`, `isPortuguese`, `languageName` |
| `ledger/` | `@Global()` `LedgerModule` with `LinkedTransactionsService` (writes the linked transaction of an investment, movement or goal deposit) + `linked-rows.ts` (filters and sums that skip those rows) |
| `logging/` | nestjs-pino config + `RequestIdMiddleware` (all routes) |
| `ownership/` | `@Global()` `OwnershipModule` with `OwnedRefsService` (reference-id ownership checks; queries `PrismaService` directly, outside any open unit of work) |
| `pipes/` | `ZodValidationPipe` |
| `prisma/` | `PrismaService` singleton + `PrismaModule` |
| `throttling/` | `UserThrottlerGuard` (`APP_GUARD` in `app.module.ts`): buckets by `sha256(bearer token)`, falling back to `req.ip` — behind Railway's edge all users share a few proxy IPs |
| `unit-of-work/` | `IUnitOfWork` + `UNIT_OF_WORK`; `PrismaUnitOfWork` keeps the open transaction in AsyncLocalStorage (15s timeout) and gives repositories `client`, `transaction()` and `batch()`; `@Global()` `UnitOfWorkModule` |
