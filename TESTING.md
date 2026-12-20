# Testing Guide

Canonical testing reference for the monorepo. Four unit-test suites, one API integration suite and one E2E suite:

| Suite | Framework | Location | Files | Run (from workspace) |
|---|---|---|---|---|
| API unit | Jest + ts-jest | `apps/api/src/**/*.spec.ts` | ~260 | `pnpm test` |
| API integration | Jest + real Postgres | `apps/api/test/integration/*.int-spec.ts` | 9 | `pnpm test:integration` |
| Web unit | Vitest + Testing Library (happy-dom) | `apps/web/src/**/*.test.{ts,tsx}` | ~280 | `pnpm test` |
| shared-utils | Vitest (node) | `packages/shared-utils/src/*.test.ts` | 16 | `pnpm test` |
| shared-validators | Vitest (node) | `packages/shared-validators/src/*.test.ts` | 17 | `pnpm test` |
| Web E2E | Playwright (Chromium) + axe | `apps/web/integration-tests/**/*.spec.ts` | 34 (~170 tests) | `pnpm test:e2e` |

`pnpm test` from the repo root runs the four unit suites via Turborepo (`turbo run test`; the pipeline depends on `^build`, so shared packages build first). The API integration suite needs a Postgres database and is not part of `pnpm test`. Playwright is **not** part of `pnpm test`; CI runs only its smoke set (`e2e-smoke` job), and the rest runs locally.

## Commands

```bash
# Everything (unit suites only)
pnpm test                        # from repo root, via turbo

# Repo-wide checks CI also runs
pnpm format:check                # Prettier
pnpm depcruise                   # architecture rules (.dependency-cruiser.cjs)
pnpm check:size                  # 300-line limit with recorded exceptions (scripts/check-file-size.mjs)
pnpm check:layout                # API module layout (scripts/check-module-layout.mjs)
pnpm knip                        # unused files and dependencies (knip.json)

# API (Jest)
cd apps/api
pnpm test                        # run once
pnpm test:watch                  # watch mode
pnpm test:cov                    # with coverage (enforces thresholds)
pnpm test:debug                  # node --inspect-brk, --runInBand
pnpm test:integration            # real-Postgres specs (needs INTEGRATION_DATABASE_URL, see below)

# Web unit (Vitest)
cd apps/web
pnpm test                        # run once (alias: test:unit)
pnpm test:unit:watch             # watch mode
pnpm test:coverage               # with coverage (enforces thresholds; this is what CI runs)

# Web E2E (Playwright)
cd apps/web
pnpm test:e2e                    # headless, every project
pnpm exec playwright test --project smoke-desktop --project smoke-phone   # the smoke set CI runs
pnpm test:e2e:ui                 # interactive UI mode
pnpm test:e2e:headed             # see the browser
pnpm test:e2e:debug              # debug mode

# Shared packages (Vitest)
cd packages/shared-utils
pnpm test | pnpm test:watch | pnpm test:coverage
pnpm test:mutation               # Stryker on the money math (score 80 or more; CI runs it)

cd packages/shared-validators
pnpm test | pnpm test:watch | pnpm test:coverage
```

## Coverage gates

Every testable workspace has coverage thresholds configured — a 75% floor on all four metrics (statements, branches, functions, lines). Web ratchets statements/lines higher as an honest baseline of its measured surface:

| Workspace | Config | Thresholds (stmts/branch/func/lines) | Enforced by |
|---|---|---|---|
| apps/api | `jest.config.js` `coverageThreshold` | 75 / 75 / 75 / 75 | `pnpm test:cov` (CI) |
| apps/web | `vitest.config.ts` `coverage.thresholds` | 81 / 75 / 75 / 84 | `pnpm test:coverage` (CI) |
| packages/shared-utils | `vitest.config.ts` | 75 / 75 / 75 / 75 | `pnpm test:coverage` (CI) |
| packages/shared-validators | `vitest.config.ts` | 75 / 75 / 75 / 75 | `pnpm test:coverage` (CI) |

Notes:

- Thresholds only trip when tests run **with coverage**. CI runs the coverage command of every workspace (`test:cov` for the API, `test:coverage` for the others), so every gate is enforced on each push and PR. The root `pnpm test:cov` only reaches the API (the other workspaces name the script `test:coverage`).
- Coverage measures the **whole unit-testable surface** (`include` covers all source files, not just imported ones), so a net-new untested file lowers the number. Non-unit-testable glue is explicitly excluded: web excludes `src/app/**`, i18n setup, middleware, providers, `components/auth/**`, Web Worker entries (`*.worker.ts`) and a few presentational `ui/` primitives (covered by E2E instead; the middleware's rules are unit-tested in `lib/auth/route-guard.ts`); api excludes `main.ts`, `instrument.ts`, the three `cli/*.ts` entry points (their `*-command.ts` cores are tested) and `*.module.ts`.
- Treat 75% as a floor, not a target — raise the ratchet as gaps close, never lower it.

## Mutation tests (Stryker)

`packages/shared-utils/stryker.config.mjs` mutates the money math — `installment.ts`, `cdi.ts`, `format.ts`, `investment.ts`, `budget.ts` — (a `+` into a `-`, a `<` into a `<=`, …) and checks that a test fails each time. The run fails below a mutation score of 80 (`thresholds.break`). A surviving mutant is a bug the tests would not catch: add the test that kills it. `xirr.ts` is left out on purpose (two solvers reach the same answer, so a mutant in one is hidden by the other); its exact-value tests live in `xirr.test.ts`. CI runs `pnpm --filter @arcula/shared-utils test:mutation` in the `test` job.

## Backend unit tests (Jest)

- One colocated `*.spec.ts` per use case under `apps/api/src/modules/<module>/application/**`. Infrastructure also has specs (auth config, access tokens, active users, the JWT guard, decorators, pipes, filters, AI settings and providers, request-id middleware, throttler guard, `app.setup`), and so do the CLI cores (`src/cli/*-command.ts`).
- Tests build a NestJS `TestingModule` and mock the **repository or DAO interface** via its Symbol token — never mock Prisma directly. The exception is `prisma-*.repository.spec.ts` / `prisma-*.dao.spec.ts`, which fake the client behind `new PrismaUnitOfWork(db as any)` to assert where-clauses. A use case that opens a unit of work gets `{ run: jest.fn((work) => work()) }` for `UNIT_OF_WORK`. Auth use cases mock the `PASSWORD_HASHER` and `MAILER` ports the same way. `as any` is acceptable in test mocks only.

```typescript
describe('CreateTransactionUseCase', () => {
  let useCase: CreateTransactionUseCase;
  let mockRepository: jest.Mocked<ITransactionRepository>;

  beforeEach(async () => {
    mockRepository = { create: jest.fn(), ... };
    const module = await Test.createTestingModule({
      providers: [
        CreateTransactionUseCase,
        { provide: TRANSACTION_REPOSITORY, useValue: mockRepository },
      ],
    }).compile();
    useCase = module.get(CreateTransactionUseCase);
  });

  it('creates transaction via repository', async () => {
    mockRepository.create.mockResolvedValue(mockEntity);
    await useCase.execute('user-123', input);
    expect(mockRepository.create).toHaveBeenCalledWith({ ... });
  });
});
```

## API integration tests (Jest + Postgres)

`apps/api/test/integration/*.int-spec.ts` (config: `apps/api/jest.integration.config.js`) run the real repositories, use cases and HTTP stack against a throwaway Postgres. They cover what a mocked Prisma cannot: raw SQL (`updateEach`, the Drive fingerprint query), unit-of-work rollbacks, conditional-update races (`raceOnLockedRow`; first-run setup, refresh-token rotation), and whole flows. Add one when you write raw SQL or a rollback a use case depends on.

| Suite | Covers |
|---|---|
| `auth-flow` | Setup (incl. two racing setups → one admin), sign-in, the guard (forged, expired, deleted user), refresh rotation and reuse detection, sessions, password change, sign-up modes, password reset |
| `admin` | Invites (one-time, email-locked), the admin routes (403 for a member, disable, promote, delete, reset link, sign-up mode), the `reset-password` CLI |
| `cross-user-access` | Every route that takes an id answers 404 to another user and changes nothing — with no RLS, this suite is what proves user isolation. A new route that takes an id (path or body) gets a case |
| `delete-account` | Deleting the login removes the profile and everything under it in one statement; the last-admin rule |
| `backup-restore` | A snapshot restores every login and row on an empty install; refuses an install with accounts; needs the key for an encrypted file; the `backup-now` CLI |
| `chat-repositories`, `google-drive-repositories`, `installment-repositories`, `unit-of-work` | Raw SQL, locks and rollbacks of those repositories |

`test/integration/http-app.ts` boots the real `AppModule` over HTTP with the real guard, cookies and rate limits, every outside service off (SMTP, AI, Google, Sentry) and the crons stopped. Import it before the app: it sets the environment ConfigModule reads. Its `client()` gives each call a new client address (the app trusts one proxy hop), so one test's login attempts never use up another test's limit. `cross-user-access` boots `AppModule` with a header guard in place of the JWT guard.

The schema comes from the real migrations (`prisma migrate deploy`). The specs truncate every table, so `test/integration/database.ts` refuses any `INTEGRATION_DATABASE_URL` that is not local or whose database name does not end in `_test`. For the local run commands, see `apps/api/AGENTS.md`.

## Web unit tests (Vitest)

Colocated `*.test.{ts,tsx}` files under `apps/web/src/` (features, components, lib, hooks). Environment is happy-dom; assertions use jest-dom matchers (`toBeInTheDocument()`, not `toBeDefined()`).

**Global setup** — `apps/web/vitest.setup.ts`, for every test:

- resets the session store after each test (`resetSessionForTests()` from `@/lib/auth/session`): each test starts signed out and not yet asked
- `zustand` — every store resets after each test (`__mocks__/zustand.ts`); set state with `useXStore.setState(...)`
- `next-themes` — light theme, `setTheme: vi.fn()`
- `@/hooks/use-mobile` — `useIsMobile` returns `false`
- `next-intl` — messages resolved from the real `messages/en.json`
- `@/features/guides/tour/tour-provider` — no-op tour controls

Override per-test with `vi.mocked(useIsMobile).mockReturnValue(true)`; use `vi.unmock()` to test the real implementation.

**Shared test utilities** (`apps/web/src/test-utils/` — import from `@/test-utils`):

- Factories: `makeCategory()`, `makeTransaction()`, `makeCreditCard()`, `makeFund()`, `makeInvestment()`, `makeInvestmentMovement()`, `makeInstallmentPurchase()`, `makeWishlistItem()`, `makePurchaseList()`, `makePurchaseListItem()`, `makeCdiYield()`, `makeMonthTrendItem()`, `makeBudgetGroup()`, `makeBudgetGroupMonthlyTarget()`, `makeAllowance()` — pass only overrides
- Auth (`auth.ts`): `makeAuthUser()`, `makeAuthSession()`, `makeManagedUser()`, `makeInvite()`, `makeSession()`; `jsonResponse(body, status?, headers?)` for a mocked `fetch`; `stubWebLocks()` / `restoreWebLocks()` (happy-dom lists `navigator.locks` but answers null; the session's cross-tab refresh needs it)
- Query stubs: `useQueryStub(data)`, `useQueryLoadingStub()`, `useQueryErrorStub(message)`; mutation stub: `useMutationStub()`
- `createQueryWrapper()` — `QueryClientProvider` wrapper for `renderHook`
- `renderMutationHook` (`src/test-utils/invalidation.tsx`, not in the barrel) — pins the exact keys a mutation invalidates

**What stays inline** (Vitest hoists `vi.mock`; wrappers break hoisting): the feature's own hook mocks, `vi.mock("@/lib/api-client", ...)` in hook tests, and `vi.mock("@arcula/shared-utils", ...)` where the `formatCurrency` mock varies. Mock shared-utils by spreading the real module (`async (importOriginal) => ({ ...(await importOriginal()), formatCurrency: ... })`): a partial object mock turns every other helper into `undefined`.

## Shared package tests (Vitest)

Colocated `*.test.ts` in `packages/shared-utils/src/` (date, format, CDI, benchmark, XIRR, installment, CSV, system categories and the other shared helpers) and `packages/shared-validators/src/` (Zod schemas, incl. auth). Node environment, no DOM.

## E2E tests (Playwright)

```
apps/web/integration-tests/
├── fixtures/               # Login, Form, Dialog, ApiMock, MonthSelector
├── page-objects/           # SidebarPO, ListPagePO, DashboardPO
├── smoke/                  # smoke.spec.ts + empty-account.ts: the set CI runs
├── global-setup.ts         # starts the mock API, signs in, saves auth state
├── global-teardown.ts      # stops the mock API
├── mock-api-server.ts      # in-process stand-in for the API's /api/auth routes
└── <feature>/*.spec.ts     # 34 spec files across 23 dirs (~170 tests)
```

Config: `apps/web/playwright.config.ts`. Four projects, all Chromium: `no-auth` (matches `auth/**` — login, signup, reset password, protected routes), `authenticated` (everything else except `smoke/`, reusing the saved storage state), and `smoke-desktop` / `smoke-phone` (the smoke set at desktop width and at a 375 px phone, `en-US`). The `webServer` block starts `next dev` on :3000 (`E2E_PORT` moves it, `E2E_BASE_URL` points at another server) and reuses a running server outside CI.

### The smoke set (CI)

`smoke/smoke.spec.ts` opens the pages a person sees first (dashboard, transactions, settings) with an empty account (`empty-account.ts` mocks the data routes) and AI off, at both widths. Each page must render, have no serious or critical axe violation (`@axe-core/playwright`, WCAG 2 A/AA), and never scroll sideways on a phone. It also checks the sign-in page the same way, the add-transaction shortcut, that Settings says AI is off, the PWA manifest, and that the service worker is served versioned and never cached. The CI job `e2e-smoke` installs Chromium and runs `--project smoke-desktop --project smoke-phone`, and uploads the HTML report when it fails.

### Mock API

No database or real API is needed. The Next dev server rewrites `/api/*` to `API_INTERNAL_URL` (default `http://localhost:3001`), and `global-setup.ts` starts `mock-api-server.ts` on that port. It answers `GET /api/auth/setup`, login, sign-up, refresh, logout, reset request/confirm and `GET /api/auth/me`, and sets or clears the `arcula_refresh` cookie like the real API; anything else that reaches it gets a 500, as a dead API would. Each spec mocks the data routes it needs in the browser with the `ApiMock` fixture, before the request leaves. Test credentials are fixed: `test@example.com` / `testpassword123` (an ADMIN with id `00000000-0000-0000-0000-000000000001`); a reset token of `valid-token` is accepted.

Global setup then signs in through the real login page and saves the cookie to `integration-tests/.auth/user.json` for the authenticated projects. If the port is taken (a real API is running) or the sign-in fails, it writes an empty auth state and the authenticated specs are skipped — check the setup warnings if everything "passes" suspiciously fast.

`TEST_USER_EMAIL` / `TEST_USER_PASSWORD` only change what `auth/login.spec.ts` types; the mock accepts only the fixed pair.

**Locale requirement**: global setup must create its browser context with `{ locale: 'en-US' }` (it does — don't remove it). Raw Playwright contexts inherit the OS locale, and on a pt-BR system the sign-in page renders in Portuguese, breaking the English label selectors (`getByLabel('Email')`, `/sign in/i`).

### Fixtures

```typescript
const login = new Login(page);           // withCredentials(email, pass), ensureAuthenticated(), logout()
const form = new Form(page);             // textInputFor(label), selectFor(label)
const dialog = new Dialog(page);         // waitForOpen(), close()
const apiMock = new ApiMock(page);       // mock(pattern, response), mockTransactions([...]),
                                         // mockCategories, mockCreditCards, mockInvestments,
                                         // mockFunds, mockWishlist, mockBudgetGroups,
                                         // mockProfile, mockMonthlySummary, ...
```

### Page objects

- `ListPagePO(page, headingRegex)` — any entity list page: `goto()`, `expectHeadingVisible()`, `expectAddButtonVisible()`, `expectItemVisible(text)`, `expectItemsVisible(...texts)`, `expectEmptyState()`
- `DashboardPO(page)` — `goto()`, `expectSummaryCardsVisible()`
- `SidebarPO(page)` — `navigateTo(name)`, `openMobileDrawer()`, `closeMobileDrawer()`, `expectNavVisible()`

### Writing E2E tests

Follow `/playwright-patterns` (`.claude/commands/playwright-patterns.md`): describe blocks set user context ("when user..."), test blocks state outcomes ("sees..."), expensive setup in `beforeAll`, one behavior per test, `test.describe.configure({ mode: 'serial' })` for sequential journeys.

**Selector pitfall**: the sidebar renders global "Quick add" / "Add" buttons on every page, so loose selectors like `getByRole('button', { name: /add/i })` match multiple elements. Use exact accessible names (e.g. `/add item/i`, `/add transaction/i`).

## CI

`.github/workflows/ci.yml`, on push/PR to `master`. Five jobs:

1. **commitlint** (pull requests only) — every commit message in the PR follows conventional commits (`commitlint.config.mjs`).
2. **test** — checkout, pnpm 10.12.3, Node 22, `pnpm install --frozen-lockfile`, `pnpm format:check`, `prisma generate`, build the shared packages (`shared-*` + `database`), `pnpm depcruise`, `pnpm check:size`, `pnpm check:layout`, `pnpm knip`, then every unit suite **with its coverage threshold**: api `test:cov`, then `test:coverage` for shared-utils (followed by its Stryker `test:mutation`), shared-validators and web.
3. **integration** — a Postgres 16 service (`arcula_test`), `prisma migrate deploy`, a `prisma migrate diff --exit-code` drift check against `schema.prisma`, then `pnpm --filter @arcula/api test:integration`. A migration that fails or drifts fails the run.
4. **build** (needs test) — `pnpm build` + `pnpm lint` (`tsc --noEmit`) + `pnpm eslint`.
5. **e2e-smoke** (needs test) — builds the shared packages, installs Chromium, runs the Playwright smoke set against the mock API; uploads the report on failure.

There is no deploy job; `release.yml` builds images on a version tag. `security.yml` runs gitleaks, `pnpm audit` and CodeQL (see `docs/SECURITY-CHECKS.md`), and Dependabot opens grouped weekly dependency updates, each of which runs this pipeline.

## Notes

- **Where a database is used**: backend unit tests mock repositories and DAOs (business logic without a DB); the API integration suite runs on a throwaway Postgres for raw SQL, rollbacks, races and HTTP flows; E2E covers the browser flow with a mock API and mocked data routes.
- **Naming**: `*.spec.ts` = Jest (api) and Playwright (`apps/web/integration-tests`); `*.int-spec.ts` = API integration (Jest + Postgres); `*.test.{ts,tsx}` = Vitest (web, shared packages).
- **Turbo**: `test` depends on `^build` — if shared packages changed, run `pnpm build` (or root `pnpm test`, which handles it) before testing an app workspace directly.
