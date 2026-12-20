# Testing Guide

Canonical testing reference for the monorepo. Five unit-test suites, one API integration suite and one E2E suite:

| Suite | Framework | Location | Files | Run (from workspace) |
|---|---|---|---|---|
| API unit | Jest + ts-jest | `apps/api/src/**/*.spec.ts` | 204 | `pnpm test` |
| API integration | Jest + real Postgres | `apps/api/test/integration/*.int-spec.ts` | 5 | `pnpm test:integration` |
| Web unit | Vitest + Testing Library (happy-dom) | `apps/web/src/**/*.test.{ts,tsx}` | 207 | `pnpm test` |
| Mobile unit | Vitest + Testing Library (react-native-web, happy-dom) | `apps/mobile/src/**/*.test.{ts,tsx}` | 97 | `pnpm test` |
| shared-utils | Vitest (node) | `packages/shared-utils/src/*.test.ts` | 15 | `pnpm test` |
| shared-validators | Vitest (node) | `packages/shared-validators/src/*.test.ts` | 16 | `pnpm test` |
| Web E2E | Playwright (Chromium) | `apps/web/integration-tests/**/*.spec.ts` | 36 (~168 tests) | `pnpm test:e2e` |

`pnpm test` from the repo root runs the five unit suites via Turborepo (`turbo run test`; the pipeline depends on `^build`, so shared packages build first). The API integration suite needs a Postgres database and is not part of `pnpm test`. Playwright is **not** part of `pnpm test` and is **not** in CI — run it locally.

## Commands

```bash
# Everything (unit suites only)
pnpm test                        # from repo root, via turbo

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
pnpm test:e2e                    # headless
pnpm test:e2e:ui                 # interactive UI mode
pnpm test:e2e:headed             # see the browser
pnpm test:e2e:debug              # debug mode

# Mobile (Vitest)
cd apps/mobile
pnpm test                        # run once
pnpm test:watch                  # watch mode
pnpm test:coverage               # with coverage (enforces thresholds)

# Shared packages (Vitest)
cd packages/shared-utils
pnpm test | pnpm test:watch | pnpm test:coverage

cd packages/shared-validators
pnpm test | pnpm test:watch | pnpm test:coverage
```

## Coverage gates

Every testable workspace has coverage thresholds configured — a 75% floor on all four metrics (statements, branches, functions, lines). Web ratchets statements/lines higher as an honest baseline of its measured surface:

| Workspace | Config | Thresholds (stmts/branch/func/lines) | Enforced by |
|---|---|---|---|
| apps/api | `jest.config.js` `coverageThreshold` | 75 / 75 / 75 / 75 | `pnpm test:cov` |
| apps/web | `vitest.config.ts` `coverage.thresholds` | 81 / 75 / 75 / 84 | `pnpm test:coverage` (CI) |
| apps/mobile | `vitest.config.ts` | 75 / 75 / 75 / 75 | `pnpm test:coverage` |
| packages/shared-utils | `vitest.config.ts` | 75 / 75 / 75 / 75 | `pnpm test:coverage` |
| packages/shared-validators | `vitest.config.ts` | 75 / 75 / 75 / 75 | `pnpm test:coverage` |

Notes:

- Thresholds only trip when tests run **with coverage**. CI runs the coverage command of every workspace (`test:cov` for the API, `test:coverage` for the others), so every gate is enforced on each push and PR. The root `pnpm test:cov` only reaches the API (the other workspaces name the script `test:coverage`).
- Coverage measures the **whole unit-testable surface** (`include` covers all source files, not just imported ones), so a net-new untested file lowers the number. Non-unit-testable glue is explicitly excluded: web excludes `src/app/**`, i18n setup, middleware, Supabase glue, providers, `components/auth/**`, `features/legal/**`, Web Worker entries (`*.worker.ts`) and a few presentational `ui/` primitives (covered by E2E instead); mobile excludes `src/screen-tests/**`, expo-router `_layout.tsx` shells and third-party client init; api excludes `main.ts`, `instrument.ts`, and `*.module.ts`.
- Treat 75% as a floor, not a target — raise the ratchet as gaps close, never lower it.

## Backend unit tests (Jest)

- One colocated `*.spec.ts` per use case under `apps/api/src/modules/<module>/application/**`. Infrastructure also has specs (auth guard, decorators, pipes, filters, AI providers, request-id middleware, `app.setup`).
- Tests build a NestJS `TestingModule` and mock the **repository or DAO interface** via its Symbol token — never mock Prisma directly. The exception is `prisma-*.repository.spec.ts` / `prisma-*.dao.spec.ts`, which fake the client behind `new PrismaUnitOfWork(db as any)` to assert where-clauses. A use case that opens a unit of work gets `{ run: jest.fn((work) => work()) }` for `UNIT_OF_WORK`. `as any` is acceptable in test mocks only.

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

`apps/api/test/integration/*.int-spec.ts` (config: `apps/api/jest.integration.config.js`) run the real repositories and use cases against a throwaway Postgres. They cover what a mocked Prisma cannot: raw SQL (`updateEach`, the Drive fingerprint query), unit-of-work rollbacks, and conditional-update races (`raceOnLockedRow`). Add one when you write raw SQL or a rollback a use case depends on.

The schema comes from the real migrations, applied after `supabase-auth-stub.sql` (a stand-in for Supabase's `auth.uid()` and roles, which the RLS migrations need). The specs truncate every table, so `test/integration/database.ts` refuses any `INTEGRATION_DATABASE_URL` that is not local or whose database name does not end in `_test`. For the local run commands, see `apps/api/AGENTS.md`.

## Web unit tests (Vitest)

Colocated `*.test.{ts,tsx}` files under `apps/web/src/` (features, components, lib, hooks). Environment is happy-dom; assertions use jest-dom matchers (`toBeInTheDocument()`, not `toBeDefined()`).

**Global mocks** — `apps/web/vitest.setup.ts` auto-mocks for every test:

- `zustand` — every store resets after each test (`__mocks__/zustand.ts`); set state with `useXStore.setState(...)`
- `next-themes` — light theme, `setTheme: vi.fn()`
- `@/hooks/use-mobile` — `useIsMobile` returns `false`
- `next-intl` — messages resolved from the real `messages/en.json`
- `@/features/guides/tour/tour-provider` — no-op tour controls
- `@/lib/supabase/client` — no-op client, null session

Override per-test with `vi.mocked(useIsMobile).mockReturnValue(true)`; use `vi.unmock()` to test the real implementation.

**Shared test utilities** (`apps/web/src/test-utils/` — import from `@/test-utils`):

- Factories: `makeCategory()`, `makeTransaction()`, `makeCreditCard()`, `makeFund()`, `makeInvestment()`, `makeInvestmentMovement()`, `makeInstallmentPurchase()`, `makeWishlistItem()`, `makeCdiYield()`, `makeMonthTrendItem()`, `makeBudgetGroup()`, `makeBudgetGroupMonthlyTarget()`, `makeAllowance()` — pass only overrides
- Query stubs: `useQueryStub(data)`, `useQueryLoadingStub()`, `useQueryErrorStub(message)`; mutation stub: `useMutationStub()`
- `createQueryWrapper()` — `QueryClientProvider` wrapper for `renderHook`

**What stays inline** (Vitest hoists `vi.mock`; wrappers break hoisting): the feature's own hook mocks, `vi.mock("@/lib/api-client", ...)` in hook tests, and `vi.mock("@arcula/shared-utils", ...)` where the `formatCurrency` mock varies. Mock shared-utils by spreading the real module (`async (importOriginal) => ({ ...(await importOriginal()), formatCurrency: ... })`): a partial object mock turns every other helper into `undefined`.

## Mobile unit tests (Vitest)

- Logic/hook tests run framework-agnostic; component tests render React Native via **react-native-web** in happy-dom (`react-native` is aliased in `vitest.config.ts`).
- `apps/mobile/vitest.setup.ts` stubs native-only modules: AsyncStorage, safe-area-context, `@expo/vector-icons`, expo-constants/linking/secure-store/image-picker, react-native-svg, expo-router, `@/lib/auth`.
- Test layout: `src/screen-tests/` (full-screen render tests), plus colocated tests in `src/lib`, `src/components`, `src/api`. Shared helpers in `src/test-utils/` (factories, render, stubs, wrapper).

## Shared package tests (Vitest)

Colocated `*.test.ts` in `packages/shared-utils/src/` (date, format, CDI, benchmark, XIRR, installment, CSV and the other shared helpers) and `packages/shared-validators/src/` (Zod schemas). Node environment, no DOM.

## E2E tests (Playwright)

```
apps/web/integration-tests/
├── fixtures/               # Login, Form, Dialog, ApiMock, MonthSelector
├── page-objects/           # SidebarPO, ListPagePO, DashboardPO
├── global-setup.ts         # starts mock Supabase, signs in, saves auth state
├── global-teardown.ts      # stops mock Supabase
├── mock-supabase-server.ts # in-process GoTrue stand-in
└── <feature>/*.spec.ts     # 36 spec files across 25 feature dirs (~168 tests)
```

Config: `apps/web/playwright.config.ts`. Two projects, both Chromium: `no-auth` (matches `auth/**` — login, signup, protected routes) and `authenticated` (everything else, reusing the saved storage state). The `webServer` block starts `pnpm run dev` on :3000 automatically — no separate backend needed, API responses are mocked per-test at the browser route level with the `ApiMock` fixture.

### Mock Supabase auth

No local Supabase stack is required. `global-setup.ts` checks whether the `NEXT_PUBLIC_SUPABASE_URL` from `apps/web/.env.local` (or the env) is reachable; if not, it starts `mock-supabase-server.ts` on that URL's port (default 54321). The mock implements the GoTrue endpoints the app uses (`/auth/v1/signup`, `/token`, `/user`, `/logout`, `/settings`) and issues a self-signed JWT for a fixed test user. Global setup then signs in through the real login page, pre-accepts the cookie notice, and saves the session to `integration-tests/.auth/user.json` for the `authenticated` project.

`TEST_USER_EMAIL` / `TEST_USER_PASSWORD` env vars are optional (defaults: `test@example.com` / `testpassword123`).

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

`.github/workflows/ci.yml`, on push/PR to `master`. Three jobs:

1. **test** — checkout, pnpm 10.12.3, Node 22, `pnpm install --frozen-lockfile`, `prisma generate`, build the shared packages (`shared-*` + `database`), then every unit suite **with its coverage threshold**: api `test:cov`, then `test:coverage` for shared-utils, shared-validators, web and mobile.
2. **integration** — a Postgres 16 service (`arcula_test`), `supabase-auth-stub.sql`, `prisma migrate deploy`, a `prisma migrate diff --exit-code` drift check against `schema.prisma`, then `pnpm --filter @arcula/api test:integration`. A migration that fails or drifts fails the run.
3. **build** (needs test) — `pnpm build` + `pnpm lint` (`tsc --noEmit`).

There is no deploy job. Playwright E2E does not run in CI.

## Notes

- **Where a database is used**: backend unit tests mock repositories and DAOs (business logic without a DB); the API integration suite runs on a throwaway Postgres for raw SQL, rollbacks and races only; E2E covers the full browser flow with mocked API responses.
- **Naming**: `*.spec.ts` = Jest (api) and Playwright (`apps/web/integration-tests`); `*.int-spec.ts` = API integration (Jest + Postgres); `*.test.{ts,tsx}` = Vitest (web, mobile, shared packages).
- **Turbo**: `test` depends on `^build` — if shared packages changed, run `pnpm build` (or root `pnpm test`, which handles it) before testing an app workspace directly.
