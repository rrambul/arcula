# apps/api — NestJS Backend (DDD/Clean Architecture)

## OVERVIEW

NestJS 11 REST API on port 3001 (env `PORT`/`API_PORT`), global prefix `/api`. 28 modules. CRUD modules follow 4-layer DDD (domain → application → infrastructure → presentation); read-only aggregation and AI modules intentionally run thinner (see MODULES). Auth is built in: a global `JwtAuthGuard` checks a 15-minute HS256 access token and the user's current state (see AUTH). Rate limiting is global via `UserThrottlerGuard` ("short" 10 req/s, "medium" 100 req/min, bucketed per signed-in caller, else per IP — see INFRASTRUCTURE). Structured logging via nestjs-pino; errors go to Sentry or GlitchTip (`instrument.ts`, enabled when `SENTRY_DSN` is set). Background jobs run on `@nestjs/schedule` (see CRON JOBS). In a container, `entrypoint.sh` runs `prisma migrate deploy` and stops if it fails, then starts `node dist/main.js`.

Root `CLAUDE.md` holds the cross-cutting rules (repository/DAO/unit-of-work patterns, auth, linked ledger transactions, propose-only chat writes, no RLS). This file adds what you need inside `apps/api`.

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
│   ├── mappers/<name>.mapper.ts                  # toDomain(), Decimal→number
│   └── services/                                 # External APIs (e.g. BcbCdiService)
├── presentation/
│   └── controllers/<name>.controller.ts          # REST, @CurrentUserId, ZodValidationPipe
└── <name>.module.ts                    # Wires Symbol→PrismaRepo, registers use cases
```

Exceptions: `health` and `purchase-wishlist` keep the controller directly under `presentation/` (no `controllers/` subdir); `backup` is flat (controller, service, storage targets, snapshot crypto and the restore core side by side in the module folder); `ai-status` is presentation only; `auth` adds `application/admin/` (the admin use cases), `application/ports/` (`PASSWORD_HASHER`, `MAILER`) and `presentation/refresh-cookie.ts`. `pnpm check:layout` (`scripts/check-module-layout.mjs`) fails on a module that has `domain/` without the other three layers, or no `presentation/`; `backup` is its one recorded flat module.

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
| Admin-only route | Controller or method | Add `@AdminOnly()`; members get 403 |
| Validation | Controller `@Body()`/`@Query()` | `new ZodValidationPipe(schema)` |
| Global HTTP middleware | `src/app.setup.ts` | helmet, compression, cookie-parser, CORS, 8 MB JSON limit (receipt uploads), `trust proxy` from `TRUST_PROXY_HOPS` |
| Exception handling | `src/infrastructure/filters/` | `AllExceptionsFilter`, bound via `APP_FILTER` in `LoggingModule`; a transient database error (`infrastructure/prisma/transient-error.ts`) answers 503 with `Retry-After`, and so does a `ServerBusyException` (`server-busy.exception.ts`, `code: "SERVER_BUSY"`: a use case that gave up on a slow server and changed nothing); a string `code` in an `HttpException` body is passed through |
| Request logging | `src/infrastructure/logging/` | pino + `RequestIdMiddleware`; `x-request-id` exposed; auth header redacted |
| Sum transactions next to investments/goals | `src/infrastructure/ledger/linked-rows.ts` | `UNLINKED_TRANSACTION_WHERE`, `sumInvestedInRange`, `sumGoalDepositsInRange` (plus `sumInvestedByUtcMonth`, `sumGoalDepositsByUtcMonth`: several months in one query per table) — skip the rows investing and goal deposits write, or you count them twice (CLAUDE.md pitfall) |
| Write the linked transaction of an investment/goal deposit | `src/infrastructure/ledger/linked-transactions.service.ts` | Takes the surrounding transaction's client; `WriteOptions.locale` names the language of the system category it creates on first use |
| Encrypt data at rest | `src/infrastructure/crypto/aes-gcm.ts` | AES-256-GCM + `parseAes256Key` (64-hex or base64; throws on a malformed key). Used by backup snapshots and Drive refresh tokens |
| Chat tools and prompt | `src/modules/chat/application/` | `tools/read-tools.ts` (read-only, over `CHAT_READ_DAO`), `system-prompt.ts`, `conversation.ts`; writes only via `proposals/action-registry.ts`, whose lookups go through `ActionDeps.lookups` (`PROPOSAL_LOOKUP_DAO`) |
| Sign-in, sessions, invites, resets | `src/modules/auth/` | See AUTH below |
| Admin commands | `src/cli/` | `reset-password.ts`, `restore-backup.ts`, `backup-now.ts` (entry points) + `*-command.ts` (tested cores). Built to `dist/cli/*.js`; run with `docker compose exec api node dist/cli/<name>.js` |
| Restore a backup snapshot | `src/cli/restore-backup.ts` + `src/modules/backup/restore-snapshot.ts` (tested core) | Only into an empty install. See `docs/BACKUP.md` |

## CONVENTIONS

- **Use case size**: a use case orchestrates. Tool definitions, prompt builders, query helpers and pure transforms go in their own files next to it, with specs (see `modules/chat/application/`, `transactions/application/recurrence.ts`, `installments/application/installment-children.ts`). Shared query logic goes in `src/infrastructure/` (e.g. `ledger/linked-rows.ts`), not copied between modules.
- **Entity immutability**: Props are `private readonly`. Exceptions: `categories` and `budget-groups` entities have a mutable `update()`.
- **Entities own their rules** (ADR 0007): `confirm()`, `reschedule()`, `edit()`, … return the patch to write or refuse with `DomainRuleViolation` (400 via `AllExceptionsFilter`). Use cases load the entity, call the method, save. A 404 stays the use case's call.
- **Missing rows** (ADR 0008): `find*` returns null; an `update` or `delete` by id returns null or false (`nullIfMissing` in `src/infrastructure/prisma/missing-row.ts` catches Prisma's P2025). The use case throws `NotFoundException`, or decides it is a no-op. `src/modules/repository-not-found.spec.ts` checks every such write.
- **Repository injection**: Symbol tokens (`TRANSACTION_REPOSITORY`), never class-based injection.
- **No PrismaService in use cases, in any module**: add a repository method, use another module's exported repository token (`CATEGORY_REPOSITORY`, `CREDIT_CARD_REPOSITORY`, `TRANSACTION_REPOSITORY`, ...), or add a DAO for a cross-table or query-shaped read: `I<Name>Dao` + `<NAME>_DAO` in `application/daos/<name>.dao.interface.ts`, `Prisma<Name>Dao` in `infrastructure/daos/prisma-<name>.dao.ts` (injects `PrismaUnitOfWork`, reads through `uow.client`, converts Decimals, returns plain rows, never writes). One DAO per use case/aggregate, not per table; its spec fakes the client behind `new PrismaUnitOfWork(db as any)` and the use-case spec mocks the interface. Only the backup snapshot and the profile export read `PrismaService` directly (whole-table dumps), plus the guard's `ActiveUsers` in `infrastructure/auth/`. Multi-step writes go in `uow.run(...)` (`UNIT_OF_WORK`). Prisma repositories inject `PrismaUnitOfWork` (not `PrismaService`) and query through `uow.client`, `uow.transaction(db => ...)` or `uow.batch(db => [...])`, so every repository joins an open unit of work.
- **User isolation**: there is no RLS. Every repository and DAO query on user data filters by `userId` (including `updateMany`, `deleteMany`, counts and raw SQL), and a row of another user answers 404, the same as a missing one.
- **Reference ids are checked before a write stores them**: create/update use cases that accept a `categoryId`, `creditCardId`, `fundId`, `transactionId` or id list call `OwnedRefsService` first (transactions, installments, funds, budget-groups, purchase-wishlist, import do). It queries through `PrismaUnitOfWork`, so the check joins the caller's unit of work. `OwnershipModule` and `LedgerModule` are `@Global()`, but feature modules still import them explicitly so they compile in isolation.
- **Mapper rule**: Always convert `Decimal` → `Number()`. Never return raw Prisma types from domain.
- **Use case naming**: `Create<Name>UseCase`, `List<Name>UseCase`, etc.
- **Controller decorators**: `@CurrentUserId()` for auth, `ParseUUIDPipe` for ID params.
- **User-facing AI endpoints take `?locale=`** (insights, cashflow, anomalies, chat, health-score, budget-recommendations, review): passed through to the use case; the model is told to answer in that language (pt-BR default product locale). Structured-output AI endpoints (categorize, receipts/scan, import) take no locale param.
- **Test pattern**: `.spec.ts` colocated with use cases. Mock repos and DAOs via `jest.fn()`. `as any` acceptable in mocks only. Jest coverage gated at 75% on statements/branches/functions/lines (`jest.config.js`; `main.ts`, `instrument.ts`, the three `cli/*.ts` entry points and `*.module.ts` excluded).
- **Lint** (`pnpm lint`) type-checks `src/` and the integration suite (`test/tsconfig.json`).
- **Integration tests** (`test/integration/*.int-spec.ts`, `jest.integration.config.js`): real repositories on a throwaway Postgres, for raw SQL, rollbacks, races and whole flows over HTTP (current suites: admin, auth-flow, backup-restore, chat repositories, cross-user access, dashboard reads (the summary, allowance and commitment SQL and their query counts), delete-account, domain rules, google-drive repositories, installment repositories, unit of work). `http-app.ts` boots the real `AppModule` with the real guard, cookies and rate limits, every outside service off and the crons stopped; `client()` gives each call a new client address, so rate limits never leak between tests. CI runs them in the `integration` job. Locally:
  ```bash
  docker run --rm -d --name arcula-int-test -e POSTGRES_PASSWORD=pw -e POSTGRES_DB=arcula_test -p 55433:5432 postgres:16-alpine
  export INTEGRATION_DATABASE_URL=postgresql://postgres:pw@127.0.0.1:55433/arcula_test
  (cd ../../packages/database && DATABASE_URL=$INTEGRATION_DATABASE_URL DIRECT_URL=$INTEGRATION_DATABASE_URL npx prisma migrate deploy)
  pnpm test:integration
  docker stop arcula-int-test
  ```
  `cross-user-access.int-spec.ts` boots the whole `AppModule` (auth swapped for a header guard, outside services blanked, crons stopped) and checks that every route taking an id answers 404 to another user and leaves the owner's rows unchanged. A new route that takes an id, in the path or the body, gets a case there. With no RLS, this suite is what proves that users of one install can't reach each other's data. The suite truncates every table, so it refuses a URL that is not local or whose database name does not end in `_test`.

## AUTH

`src/infrastructure/auth/` (shared by every module, `@Global()` `AuthModule`):

- `AuthConfig` — reads `AUTH_SECRET` (at least 32 bytes, or the API refuses to start) and `APP_URL` (default `http://localhost:3000`; `https://` turns on Secure cookies). Access tokens live 15 minutes, refresh tokens 30 days.
- `AccessTokens` — signs and verifies HS256 JWTs with `subject` = user id; verification pins the algorithm and the `arcula` issuer and audience.
- `ActiveUsers` — `accessOf(userId)`: the user's role when the account exists and is enabled (else null) and the `tokensValidAfter` cut-off; read from the database behind a 30-second cache (`BoundedTtlMap`, 5,000 entries). `forget(userId)` drops a user from this process's cache: the admin actions, password change and reset, session sign-out and account deletion call it.
- `JwtAuthGuard` (`APP_GUARD`) — `@Public()` skips it; otherwise it needs `Authorization: Bearer <token>` (scheme case-insensitive), a valid token and an active user, refuses a token issued before the user's `tokensValidAfter`, sets `request.userId`, and answers 403 on an `@AdminOnly()` route for a member.

`src/modules/auth/` (`AuthFeatureModule`; exports `ResetLinks` and `USER_REPOSITORY`):

- Repositories: `USER_REPOSITORY` (incl. `createFirstAdmin`, which holds a `pg_advisory_xact_lock` so two setups make one admin, and creates the profile in the same write), `REFRESH_TOKEN_REPOSITORY` (`revokeIfActive` is the conditional update that lets one of two racing refreshes win), `PASSWORD_RESET_TOKEN_REPOSITORY`, `INVITE_REPOSITORY` (`consume` is one-time), `INSTANCE_SETTINGS_REPOSITORY`.
- Ports: `PASSWORD_HASHER` → `Argon2PasswordHasher` (`@node-rs/argon2`, argon2id with the library defaults); `MAILER` → `SmtpMailer` (nodemailer over `SMTP_URL`, from `MAIL_FROM`; `enabled` is false without `SMTP_URL`).
- `SessionIssuer` makes a session: a random refresh token stored as its SHA-256 in a family, plus an access token. `prepare` (no database call), `store` and `issued` split it for a caller that writes inside a transaction. `RefreshSessionUseCase` rotates it, preparing the next token before its unit of work; a revoked token used again within `REUSE_GRACE_MS` (10 s) throws `RefreshRaceException` (the controller keeps the cookie) when a rotation revoked it (`hasActiveToken`: the family still has a live token) and `SessionEndedException` when any other revocation did; after the grace the whole family is revoked. The rotation reads its revocation time after `lockFamily`, so the grace counts from the real rotation. It never commits more than `REFRESH_DEADLINE_MS` (12 s) after the refresh started: checked after the lock and again before the commit, it throws `ServerBusyException` and rolls back, so a browser that gave up (its 20-second `REFRESH_TIMEOUT_MS`) still holds a live cookie. `lockFamily` lowercases the id (the advisory key hashes its text). A password reset reads the link's user without spending it, locks the user's families, and only then reads its cut-off time and consumes the link, so a rotation that locked first loses its access token too. Every refusal that ends the session is a `SessionEndedException`, the only error on which the controller clears the cookie.
- `LoginUseCase` verifies a dummy hash for an unknown email and gives one message for both failures; a disabled account is told only after the right password.
- `SignupUseCase` consumes the invite in the same unit of work that creates the user, so a failed sign-up leaves the invite valid; without an invite it needs `SignupMode.OPEN`.
- `ChangePasswordUseCase`, `ConfirmPasswordResetUseCase`, `RevokeSessionUseCase` and `RevokeOtherSessionsUseCase` (every session but the request cookie's; 400 when the cookie is not one of the user's) call `IUserRepository.invalidateAccessTokens` (sets `users.tokens_valid_after`, rounded down to the second like a JWT `iat`), so access tokens issued before stop working at once; a password change keeps the current session's refresh family, so that tab refreshes once.
- `RequestPasswordResetUseCase` returns before any lookup and sends in the background, so neither the answer nor its timing tells which emails have accounts.
- Admin use cases (`application/admin/`): list users, change role or disabled state (never your own; disabling revokes every session; a change that could leave no admin runs under the administration advisory lock, `lockAdministration`, as does account deletion), delete a user (through the profile module's `DeleteAccountUseCase`), make a 24-hour reset link, invites (7 days), and the sign-up mode.
- Controllers: `AuthController` (`/api/auth/*`; the routes that check a secret are throttled to 5 a minute per address, refresh to 60 a minute) and `AdminController` (`/api/admin/*`, `@AdminOnly()` on the class). The refresh cookie is `arcula_refresh` (`presentation/refresh-cookie.ts`): httpOnly, `SameSite=Strict`, path `/` (the web middleware reads its presence).

## MODULES

Full DDD (entity, repository interface, Prisma repo + mapper, controller):

| Module | Notes |
|--------|-------|
| auth | Users, sessions (refresh-token families), reset links, invites, instance settings; see AUTH |
| budget-groups | Entity has mutable `update()`. Assign categories/investments/funds sub-routes; per-month target overrides (`BudgetGroupMonthlyTarget`: list/set/delete use cases) |
| categories | Exports `CATEGORY_REPOSITORY` (categorize, receipts and import read categories through it), `SeedDefaultCategoriesUseCase` (locale-aware defaults, each with its `starterKey`), `CreateCategoryUseCase` (chat). Entity has mutable `update()`; `edit()` clears `starterKey` on a rename. `ListCategoriesUseCase` with a locale renames the app-named categories (system ones, starters still keyed) into it via `localizedRenames` (`application/category-names.ts`) and `renameMany` |
| chat | Entities + repositories for threads (`CHAT_THREAD_REPOSITORY`), memories (`ASSISTANT_MEMORY_REPOSITORY`) and proposed actions (`PROPOSED_ACTION_REPOSITORY`); reads via `CHAT_READ_DAO` (read tools) and `PROPOSAL_LOOKUP_DAO` (the action registry's name→id lookups and previews). Imports SummaryModule plus the transactions, categories, funds and purchase-wishlist modules: a confirmed action runs their write use cases. `ActionDeps` assembled once in `chat.module.ts` behind `ACTION_DEPS` |
| credit-cards | Exports `CREDIT_CARD_REPOSITORY` (the `import` module imports it rather than re-binding the token) |
| funds | Fund tracking with contributions (child fund rows). `FUND_SUMMARY_DAO` for the month summary. Exports `CreateFundUseCase` (chat) |
| google-drive | One-way sync of transactions to one Google spreadsheet per month. `DRIVE_CONNECTION_REPOSITORY`, `DRIVE_MONTH_SHEET_REPOSITORY`, `DRIVE_SHEET_DAO` (rows + per-month fingerprints), `GOOGLE_DRIVE_GATEWAY` (Google REST over fetch), `DRIVE_SECRETS`/`DriveCipher` (refresh tokens + OAuth state). Exports `DisconnectDriveUseCase` for account deletion. See `docs/GOOGLE-DRIVE-SYNC.md` |
| installments | Entity has computed `installmentAmount`. Two repositories: the purchase and its parcelas (`INSTALLMENT_TRANSACTION_REPOSITORY`). Create, update, confirm (planned → real), reschedule, bulk-update and bulk-delete parcelas; child patches built in `application/installment-children.ts`. Exports both tokens and `DeleteInstallmentPurchaseUseCase` |
| investments | `BcbCdiService` (external BCB rate API; `MARKET_RATES=off` makes it send nothing and serve the built-in rate), movements/contributions, summary endpoint. Valuation math in `application/position-valuation.ts`, totals in `portfolio-aggregation.ts` |
| purchase-lists | A list entity holding its items, one repository (`PURCHASE_LIST_REPOSITORY`; reads include the items and the linked wishlist entry). `POST /:id/plan` creates the list's one wishlist entry; `PurchaseListSync` (`application/purchase-list-sync.ts`) re-prices it, and re-titles it on a rename, inside the unit of work of every list write. Totals in `application/list-totals.ts`. Imports PurchaseWishlistModule for `PURCHASE_WISHLIST_REPOSITORY` |
| purchase-wishlist | Term/tier/reorder, plus `POST /:id/schedule` (links the item to an existing transaction or creates a planned expense, via TransactionsModule). PATCH refuses a new `price` on an entry that stands for a purchase list (`purchaseListId`). Controller directly under `presentation/`. Exports `CreatePurchaseWishlistItemUseCase` (chat) and `PURCHASE_WISHLIST_REPOSITORY` (purchase-lists) |
| transactions | Exports `TRANSACTION_REPOSITORY` and the create/update/delete use cases. Recurring groups (`application/recurrence.ts`), bulk status (`PATCH /status`), `POST /copy-month` |

Thinner by design (no entities). Their reads go through `application/daos/` + `infrastructure/daos/`, or `SummaryModule` use cases:

| Module | Depends on | Notes |
|--------|-----------|-------|
| summary | `MONTHLY_SUMMARY_DAO`, `TREND_SUMMARY_DAO` | Read-only aggregation (`summary-aggregation.ts`, `trend-aggregation.ts`). Exports `GetMonthlySummaryUseCase`, `GetTrendSummaryUseCase` |
| allowance | `MONTHLY_ALLOWANCE_DAO` | Pay-yourself-first allowance, one month or a batch of months |
| commitments | `INCOME_COMMITMENT_DAO` | `GET /commitments`: share of each upcoming month's income locked into parcelas and recurring bills |
| profile | `PROFILE_REPOSITORY` + `AUTH_USERS` (`PrismaAuthUsers`: the `users` row and the last-admin check) + PrismaService (export) + GoogleDriveModule + `ActiveUsers` | Get/update/export/delete-account use cases. Delete-account refuses the only admin while other users remain (409), disconnects Google Drive (best effort), deletes the `users` row (the cascade removes the profile, every row the user owns and every session in one statement), then `activeUsers.forget(userId)`. Exports `DeleteAccountUseCase` (the admin's delete-user uses it) |
| ai-status | `AI_PROVIDER` | Presentation only. `GET /ai/status` returns `IAiProvider.info()`: on/off, provider, endpoint host, models, local or not, vision. Never the key |
| backup | PrismaService | Flat. `BackupService` dumps `BACKUP_TABLES` (incl. `users` and `instanceSettings`) to each target from `targetsFromEnv` (`backup-storage.ts`: `LocalDirTarget` for `BACKUP_DIR`, `S3Target` for `BACKUP_S3_*`), AES-256-GCM when `BACKUP_ENCRYPTION_KEY` is set, keeping `BACKUP_RETENTION` snapshots (default 30). `POST /backup/run` is `@AdminOnly()`. See `docs/BACKUP.md` |
| anomalies | `ANOMALY_DAO` + AI | Statistical candidates first, AI refines |
| budget-recommendations | SummaryModule + AI | |
| cashflow | SummaryModule + AI | `GET /cashflow-forecast` |
| categorize | `CATEGORY_REPOSITORY` + AI | |
| health-score | SummaryModule + `HEALTH_SCORE_DAO` + AI | Deterministic score + AI narrative |
| review | SummaryModule + `FINANCIAL_REVIEW_DAO` + AI | `GET /review`: six-month financial review (analysis, predictions, optimizations, watchouts) |
| import | `CATEGORY_REPOSITORY` + `IMPORT_PREVIEW_DAO` (preview) + credit-card, installment and transaction repositories + AI | `POST /import/preview`, `POST /import/commit` (one unit of work, three bulk writes planned by `application/import-writes.ts`); parsing in `application/import-parsing.ts` |
| insights | SummaryModule + AI | |
| receipts | `CATEGORY_REPOSITORY` + AI | `POST /receipts/scan` (base64 image body — hence 8 MB JSON limit). Empty result when AI is off or there is no vision model |
| health | — | Controller only. `@Public()`. Intentional |

## CRON JOBS

`ScheduleModule.forRoot()` in `app.module.ts`. Every job runs in each API instance:

| Schedule | Where | Does |
|----------|-------|------|
| `17 4 * * *` (04:17 UTC) | `auth/application/commands/purge-expired-tokens.use-case.ts` | Deletes refresh tokens, reset links and invites dead for more than 7 days |
| `0 5 * * *` (05:00 UTC) | `backup/backup.service.ts` | Daily DB snapshot to every target, then prunes to `BACKUP_RETENTION` |
| `*/10 * * * *` | `google-drive/.../auto-sync-drive.use-case.ts` | Drive sync for users with `autoSync` (per-user lock: `syncLockedUntil`) |
| `7 * * * *` | `chat/application/proposals/proposal.service.ts` | Sweeps stale proposed actions so they never come back as confirmable cards |

## AI PROVIDER (`src/infrastructure/ai/`)

Role-based, config-swappable — feature code never touches a vendor SDK or model ID:

- **`IAiProvider` + `AI_PROVIDER` Symbol** (`ai-provider.interface.ts`): `isEnabled()`, `info()` (`AiProviderInfo`: enabled, provider, endpoint host, `local`, models per role, `vision`), `complete()` (single-shot), `completeWithTools()` (agentic tool-use loop, default max 6 iterations), `completeWithImage()` (vision).
- **Off by default** (`ai-settings.ts`): `readAiSettings` turns AI on only when `AI_PROVIDER` is `anthropic` (with `ANTHROPIC_API_KEY` or `AI_API_KEY`) or `openai-compatible` (with `AI_BASE_URL` and `AI_MODEL`, or `AI_MODEL_FAST` + `AI_MODEL_SMART`; `AI_API_KEY` optional). `isLocalHost` marks a host on this machine or the local network (`localhost`, private IPs, a compose service name, `*.local`/`*.lan`/`*.internal`); `describeAi` builds `info()`.
- **Roles, not models**: use cases request `role: "fast" | "smart" | "vision"`. Models come from `AI_MODEL_FAST` / `AI_MODEL_SMART` / `AI_MODEL_VISION`; Anthropic falls back to `ANTHROPIC_DEFAULT_MODELS` (fast → `claude-haiku-5-5`, smart/vision → `claude-sonnet-5-5`); OpenAI-compatible falls back to `AI_MODEL` and has vision only with `AI_MODEL_VISION`.
- **Adapters**: `AnthropicAiProvider` (`@anthropic-ai/sdk`; system prompts get an ephemeral `cache_control` breakpoint by default, `cacheSystem`) and `OpenAiCompatibleAiProvider` (plain `fetch` to `/chat/completions`, 5-minute timeout per request; Ollama, LM Studio, vLLM, llama.cpp, OpenRouter). `ai.module.ts` picks one behind `AI_BACKEND`. Swapping vendors = new `IAiProvider` adapter bound there.
- **`CachingAiProvider`** (bound as `AI_PROVIDER`) decorates the real provider: memoizes `complete()` by input hash (6 h TTL, 500 entries) so unchanged data doesn't re-call the model. Tool-use and vision pass through uncached.
- **Disabled gracefully**: with AI off, `isEnabled()` is false and calls throw `ServiceUnavailableException` (503).

Role usage: `categorize`, `anomalies` (statistical candidates first, AI refines), chat memory extraction → fast; `insights`, `cashflow`, `health-score`, `budget-recommendations`, `review`, `chat` → smart; `receipts` → vision; `import` preview → smart (column mapping) + fast (row categorization). `chat` uses `completeWithTools` with the read tools `get_monthly_summary`, `query_transactions`, `list_categories`, `query_wishlist`, plus one `propose_<kind>` tool per action in the registry (generated in `answer-chat.use-case.ts`; they only record a PENDING `ProposedAction`). Local models without tool calls work poorly for the chat.

## INFRASTRUCTURE (`src/infrastructure/`)

| Dir | Contents |
|-----|----------|
| `ai/` | Swappable AI provider (see above) + `model-json.ts` |
| `auth/` | `AuthConfig`, `AccessTokens`, `ActiveUsers`, `BoundedTtlMap`, `JwtAuthGuard` bound globally via `APP_GUARD` in `@Global()` `AuthModule`; `@Public()`, `@AdminOnly()`, `@CurrentUserId()` (see AUTH) |
| `crypto/` | `aes-gcm.ts`: AES-256-GCM encrypt/decrypt + `parseAes256Key` |
| `filters/` | `AllExceptionsFilter` (registered via `APP_FILTER` in `LoggingModule`) |
| `i18n/` | `locale.ts`: `AppLocale`, `DEFAULT_LOCALE` (`pt-BR`), `normalizeLocale`, `isPortuguese`, `languageName` |
| `ledger/` | `@Global()` `LedgerModule` with `LinkedTransactionsService` (writes the linked transaction of an investment, movement or goal deposit) + `linked-rows.ts` (filters and sums that skip those rows) |
| `logging/` | nestjs-pino config + `RequestIdMiddleware` (all routes) |
| `ownership/` | `@Global()` `OwnershipModule` with `OwnedRefsService` (reference-id ownership checks through `PrismaUnitOfWork`, so they join an open unit of work) |
| `pipes/` | `ZodValidationPipe` |
| `prisma/` | `PrismaService` singleton + `PrismaModule`; `enum-mapping.ts` (Prisma enum → shared-types enum maps) |
| `throttling/` | `UserThrottlerGuard` (`APP_GUARD` in `app.module.ts`): buckets by `sha256(bearer token)` once the auth guard accepted the token, else by `req.ip`, so an unauthenticated request (a login attempt, a made-up token) always counts against its address. Behind a reverse proxy every household member can share one address; `TRUST_PROXY_HOPS` makes `req.ip` the real client |
| `unit-of-work/` | `IUnitOfWork` + `UNIT_OF_WORK`; `PrismaUnitOfWork` keeps the open transaction in AsyncLocalStorage (15s timeout) and gives repositories `client`, `transaction()` and `batch()`; `@Global()` `UnitOfWorkModule` |
