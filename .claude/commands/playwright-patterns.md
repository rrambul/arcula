# Playwright Patterns

Use this skill when writing or reviewing Playwright integration tests in this project.

**When to load this skill:**
- Writing new test specs in `apps/web/integration-tests/`
- Implementing or extending fixtures or page objects
- Reviewing test structure and organization
- Debugging test failures or flaky tests

---

## Two Hard-Won Rules (read first)

### 1. Manual `browser.newContext()` MUST pass `{ locale: 'en-US' }`

The test projects get `en-US` from `@playwright/test` defaults, but a raw
`chromium.launch()` + `browser.newContext()` (as in `global-setup.ts` or any
helper script) inherits the **system locale**. On a pt-BR machine the app
renders in Portuguese, English label selectors like `getByLabel('Email')`
silently fail, auth state is never saved, and **every authenticated spec gets
skipped**.

```typescript
// global-setup.ts — correct
const context = await browser.newContext({ locale: 'en-US' });
```

### 2. Never use loose button selectors like `/add|new|create/i`

The sidebar renders "Quick add" and "Add" buttons on every authenticated page.
A loose pattern either matches the sidebar button first (with `.first()`) or
throws a strict-mode violation (without it). Use the button's **exact
accessible name**:

```typescript
// Bad — matches the sidebar's "Quick add" button
page.getByRole('button', { name: /add|new|create/i }).first();

// Good — exact name of the page's button
page.getByRole('button', { name: /add item/i });
page.getByRole('button', { name: 'Add Transaction', exact: true });
```

Note: `ListPagePO.addButton` still uses the loose pattern internally — do not
copy it into new code; prefer an exact `getByRole('button', { name: ... })`.

---

## Running the Suite

From `apps/web/`:

```bash
pnpm test:e2e           # headless run (starts Next dev server via webServer config)
pnpm test:e2e:ui        # Playwright UI mode
pnpm test:e2e:headed    # headed browser
pnpm test:e2e:debug     # inspector
```

- CI runs only the **smoke set** (`smoke/`, job `e2e-smoke`:
  `playwright test --project smoke-desktop --project smoke-phone`). Every
  other spec runs locally only.
- No database or real API is required: global setup starts a mock API server
  on the port the Next dev server forwards `/api` to (see below).
- Config: `apps/web/playwright.config.ts` — 30s test timeout, 5s expect
  timeout, `fullyParallel`, `webServer: next dev --turbopack -p <E2E_PORT or 3000>`
  with `reuseExistingServer` outside CI.
- Because of `reuseExistingServer`, a stale web dev server already on port
  3000 is reused as-is. Kill it before a run, or the suite tests old code.
- A real API already listening on 3001 keeps the mock from starting, and every
  authenticated spec is skipped. Stop it (or point `API_INTERNAL_URL` at a
  free port for the dev server and the setup alike).

### Playwright Config Projects

- `no-auth` — `testMatch: /auth\/.*/`, no storage state (login, signup,
  reset-password, protected-routes specs)
- `authenticated` — everything else except `smoke/`, uses
  `storageState: AUTH_STATE_PATH`
- `smoke-desktop` / `smoke-phone` — `smoke/*.spec.ts` at Desktop Chrome and
  at a 375 px Pixel 7 viewport, `locale: 'en-US'`, signed in. Each smoke page
  must render, pass axe (`@axe-core/playwright`, no serious or critical WCAG
  2 A/AA violation) and never scroll sideways on the phone

---

## Mock API Auth Flow

The browser calls `/api/*` on the Next dev server, which rewrites it to
`API_INTERNAL_URL` (default `http://localhost:3001`). Authentication is
bootstrapped once per run by `global-setup.ts`:

1. Starts `mock-api-server.ts` on the port of `API_INTERNAL_URL` (default
   3001). It answers the API's auth routes: `GET /api/auth/setup` (setup
   done, sign-up open, email on), `POST /api/auth/login`, `/signup`,
   `/refresh`, `/logout`, `/reset/request`, `/reset/confirm` (token
   `valid-token` passes) and `GET /api/auth/me`, and sets or clears the
   `arcula_refresh` cookie like the real API. Anything else that reaches it
   gets a 500, as a dead API would: every data route must be mocked in the
   browser. Test credentials: `test@example.com` / `testpassword123` (an
   ADMIN with the fixed UUID `00000000-0000-0000-0000-000000000001`) —
   hardcoded in `mock-api-server.ts` as `TEST_USER`.
   `TEST_USER_EMAIL` / `TEST_USER_PASSWORD` only change what
   `auth/login.spec.ts` types; the mock still accepts only the fixed pair.
2. Launches Chromium with a `{ locale: 'en-US' }` context (see hard-won rule
   1), signs in through the real `/login` page, waits for the dashboard.
3. Saves the cookies (the refresh cookie) to `integration-tests/.auth/user.json`
   (`AUTH_STATE_PATH`). Each page load then refreshes against the mock and gets
   an access token. If the mock can't start or the sign-in fails, it writes an
   **empty** auth state and authenticated specs are effectively skipped —
   check setup warnings if everything "passes" suspiciously fast.

There is no cookie banner to dismiss. `global-teardown.ts` stops the mock
server if one was started.

---

## Test File Organization

### Directory Structure

```
integration-tests/
├── anomalies/                 # anomalies-card.spec.ts
├── auth/                      # login, signup, reset-password, protected-routes
├── budget-groups/             # list-budget-groups.spec.ts
├── budget-recommendations/    # budget-recommendations.spec.ts
├── cashflow/                  # cashflow-forecast.spec.ts
├── categories/                # list-categories.spec.ts
├── chat/                      # chat.spec.ts
├── credit-cards/              # list-credit-cards.spec.ts
├── dashboard/                 # dashboard-overview.spec.ts
├── funds/                     # list-funds.spec.ts
├── health-score/              # health-score-card.spec.ts
├── import/                    # import.spec.ts
├── insights/                  # insights-card.spec.ts
├── installments/              # list-installments.spec.ts
├── investments/               # list-investments.spec.ts
├── notifications/             # notification-bell.spec.ts
├── onboarding/                # onboarding.spec.ts
├── purchase-wishlist/         # list- + reorder-purchase-wishlist.spec.ts
├── pwa/                       # offline.spec.ts
├── search/                    # global-search.spec.ts
├── settings/                  # settings-page + google-drive-sync
├── smoke/                     # smoke.spec.ts (CI) + empty-account.ts
├── transactions/              # list, create, edit, delete, filter,
│                              #   categorize, scan-receipt
├── fixtures/
│   ├── api-mock.ts            # ApiMock — route interception
│   ├── dialog.ts              # Dialog — shadcn dialog interactions
│   ├── form.ts                # Form — label-based input helpers
│   ├── login.ts               # Login — auth flow
│   ├── month-selector.ts      # MonthSelector — previous/next month buttons
│   └── index.ts               # Barrel exports
├── page-objects/
│   ├── list-page.ts           # ListPagePO — generic entity list page
│   ├── dashboard.ts           # DashboardPO — dashboard landmarks
│   ├── sidebar.ts             # SidebarPO — nav links + mobile drawer
│   └── index.ts               # Barrel exports
├── global-setup.ts            # mock API + login + saved auth state
├── global-teardown.ts         # stops the mock API server
└── mock-api-server.ts         # in-process stand-in for /api/auth/* (node http)
```

### Naming Convention

Files follow the pattern: `action-entity.spec.ts` (e.g.,
`create-transaction.spec.ts`, `reorder-purchase-wishlist.spec.ts`) or
`feature-name.spec.ts` for card/page specs (e.g., `health-score-card.spec.ts`).

---

## File Template

Every test file follows this structure:

```typescript
import { test, expect, Page, BrowserContext } from '@playwright/test';
import { Form, ApiMock, Dialog } from '../fixtures';
import { AUTH_STATE_PATH } from '../global-setup';

test.describe.configure({ mode: 'serial' });

let page: Page;
let context: BrowserContext;

test.describe('Feature - Action', () => {
  let apiMock: ApiMock;
  let form: Form;
  let dialog: Dialog;

  const mockData = [/* ... */];

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({
      serviceWorkers: 'block',
      storageState: AUTH_STATE_PATH,
    });
    page = await context.newPage();
    apiMock = new ApiMock(page);
    form = new Form(page);
    dialog = new Dialog(page);

    // Mock API endpoints BEFORE navigation
    await apiMock.mockCategories(mockCategories);
    await apiMock.mockTransactions(mockTransactions);

    await page.goto('/transactions');
    await page.getByRole('heading', { level: 1, name: 'Transactions' })
      .waitFor({ state: 'visible' });
  });

  test.describe('when user performs action', () => {
    test.beforeAll(async () => {
      // Action goes here
    });

    test('sees expected outcome', async () => {
      // Assertion goes here
    });
  });

  test.afterAll(async () => {
    await context.close();
  });
});
```

---

## Authentication in Specs

**1. Storage state (preferred for authenticated tests)** — reuse the cookies
saved by global setup:

```typescript
context = await browser.newContext({
  serviceWorkers: 'block',
  storageState: AUTH_STATE_PATH,  // integration-tests/.auth/user.json
});
```

**2. Login fixture (for auth flow tests)** — use when testing the login flow
itself (these specs run in the `no-auth` project):

```typescript
const login = new Login(page);
await login.withCredentials('test@example.com', 'testpassword123');
// login.ensureAuthenticated() — goto '/' and wait for dashboard URL
// login.logout() — open the account menu, click Logout, wait for /login
```

---

## Available Fixtures

Import from `../fixtures`:

### ApiMock

Route interception for API endpoints. Always set up mocks **before**
`page.goto()`. Every helper fulfills with status 200 and JSON.

```typescript
const apiMock = new ApiMock(page);

// Domain-specific helpers (full list)
await apiMock.mockTransactions(txs);       // **/api/transactions**
await apiMock.mockCategories(cats);        // **/api/categories**
await apiMock.mockCreditCards(cards);      // **/api/credit-cards**
await apiMock.mockInvestments(invs);       // **/api/investments**
await apiMock.mockFunds(funds);            // **/api/funds**
await apiMock.mockWishlist(items);         // **/api/purchase-wishlist**
await apiMock.mockBudgetGroups(groups);    // **/api/budget-groups**
await apiMock.mockProfile(profile);        // **/api/profile
await apiMock.mockMonthlySummary(summary); // /\/api\/summary\?/ — GET /api/summary?month= only, not /trend

// Generic helper for anything else
await apiMock.mock('**/api/summary**', summary);       // the real GET /api/summary?month=
await apiMock.mock('**/api/summary/trend**', []);      // register AFTER the broad one
await apiMock.mock('**/api/investments/summary**', { totalActive: 10000 });
await apiMock.mock('**/api/installment-purchases**', mockInstallments);
await apiMock.mock('**/api/cashflow-forecast**', forecast);
```

Endpoints without a dedicated helper (installments, trend, cashflow, health
score, insights, notifications, ...) go through `apiMock.mock(pattern, body)`.

**Route order matters.** When several routes match a URL, Playwright runs
the one registered **last** first. Broad patterns also catch sub-paths:
`mockInvestments` (`**/api/investments**`) matches `/api/investments/summary`,
and `**/api/summary**` matches `/api/summary/trend`. Register the broad mock
first and the specific one after it.

`mockMonthlySummary` matches only `GET /api/summary?month=YYYY-MM` (a RegExp;
`apiMock.mock` takes a glob or a RegExp), so it does not catch
`/api/summary/trend` and needs no ordering against the trend mock.
For mocks that must react to mutations, use `page.route` directly (see
"Stateful Route Mocks" below).

### Form

Label-based input helpers that leverage accessible selectors:

```typescript
const form = new Form(page);

await form.textInputFor('Name').fill('Car Fund');
await form.textInputFor('Amount').fill('2000');
await form.selectFor('Category').selectOption('Food');
await form.dateInputFor('Date').fill('2026-04-15');

// Validation errors: assert the message text, as the specs do
await expect(page.getByText('Name is required')).toBeVisible();

const submitBtn = await form.submitButton(); // matches /create|save|submit/i
```

All three input helpers are `page.getByLabel(label)`. `await form.errorMessage(label).forTextField()`
follows the input's `aria-describedby` to the `FieldError` paragraph
(`<p id="<field>-error">`), and throws when the field shows no error. For a
plain text check, `expect(input).toHaveAccessibleDescription(message)` or
`getByText(message)` also work.

### Dialog

shadcn/ui dialog interactions:

```typescript
const dialog = new Dialog(page);

await dialog.waitForOpen();                    // waitFor visible
await expect(dialog.self).toBeVisible();       // getByRole('dialog')
await dialog.close();                          // click close, waitFor hidden
```

### MonthSelector

The app's month control (`src/features/transactions/components/month-selector.tsx`)
is a "Previous month" button, the month label and a "Next month" button.

```typescript
const monthSelector = new MonthSelector(page);   // or dashboard.monthSelector()
await monthSelector.goToPrevious();              // click "Previous month"
await monthSelector.goToNext();                  // click "Next month"
const current = await monthSelector.getCurrentMonth(); // label text, e.g. "november 2026"
```

### Login

Auth flow (against the mock API):

```typescript
const login = new Login(page);

await login.withCredentials(email, password);  // goto /login, fill, submit, wait for dashboard
await login.ensureAuthenticated();             // goto '/', wait for dashboard URL
await login.logout();                          // open "Account & settings", click Logout, wait for /login
```

---

## Page Objects

Import from `../page-objects`. Use them for list pages, the dashboard, and
sidebar navigation instead of re-writing the same locators.

### ListPagePO

Generic page object for any entity list page. Constructed with the page and a
heading regex:

```typescript
const listPage = new ListPagePO(page, /wishlist/i);

await listPage.goto('/purchase-wishlist');       // goto + wait for heading
await listPage.expectHeadingVisible();
await listPage.expectAddButtonVisible();          // caveat: loose selector, see rule 2
await listPage.expectItemVisible('New Monitor');
await listPage.expectItemsVisible('New Monitor', 'Standing Desk');
await listPage.expectEmptyState(/no items yet/i);

listPage.editButton(0);      // nth button matching /edit/i
listPage.deleteButton(1);    // nth button matching /delete/i
```

### DashboardPO

```typescript
const dashboard = new DashboardPO(page);

await dashboard.goto();                      // goto '/' + wait for /dashboard/i heading
await dashboard.expectSummaryCardsVisible(); // total income / total expenses / balance
```

`dashboard.monthSelector()` returns a `MonthSelector` for the page header's
month control. The AI cards (insights, health score, anomalies, cash-flow
forecast) are on `/review`, not the dashboard.

### SidebarPO

```typescript
const sidebar = new SidebarPO(page);

sidebar.navLink('Transactions');             // a link inside the "Main navigation" landmark
await sidebar.navigateTo('Transactions');    // click it and wait for the route (30s: dev compiles on first hit)
await sidebar.expectNavVisible('Dashboard', 'Transactions', 'Categories');

// Mobile bottom-nav drawer
await sidebar.openMobileDrawer();            // click "More", wait for "Close menu"
await sidebar.closeMobileDrawer();
```

---

## Test Structure Patterns

### Hierarchical describe Blocks

Organize tests as user journeys with nested describe blocks. Each level adds
context:

```typescript
test.describe('Transactions - Create', () => {
  // Level 1: Feature

  test.describe('when clicking "Add Transaction"', () => {
    // Level 2: User action
    test.beforeAll(async () => {
      await page.getByRole('button', { name: 'Add Transaction', exact: true }).click();
      await dialog.waitForOpen();
    });

    test('opens the new transaction dialog', async () => {
      await expect(dialog.self).toBeVisible();
    });

    test.describe('and submitting invalid form', () => {
      // Level 3: Follow-up action
      test.beforeAll(async () => {
        await form.textInputFor('Amount').fill('-100');
        await form.textInputFor('Amount').blur();
      });

      test('displays validation error for amount', async () => {
        await expect(page.getByText(/positive/i)).toBeVisible();
      });
    });
  });
});
```

**Maximum 4-5 levels of nesting** for readability.

### Naming Conventions

**describe blocks** — Use `"when..."` / `"and..."` prefixes:

```typescript
// Good
test.describe('when user views the transactions page', () => { ... });
test.describe('and filters by expense category', () => { ... });

// Bad
test.describe('Transaction List section', () => { ... });
```

**test blocks** — Use outcome-oriented verbs:

```typescript
// Good
test('displays the expense category badge', async () => { ... });
test('sees only expense transactions', async () => { ... });

// Bad
test('test headers', async () => { ... });
test('clicking button', async () => { ... });
```

**Full sentence readability** — describe + test should read as a coherent
sentence:

```
"when the user views the transactions page"
  "and filters by expense category"
    "sees only expense transactions"
```

---

## Best Practices

### 1. Separate Actions from Assertions

Actions go in `beforeAll`, assertions go in `test` blocks:

```typescript
// Good
test.describe('when user submits the form', () => {
  test.beforeAll(async () => {
    await form.textInputFor('Title').fill('Lunch');
    await form.textInputFor('Amount').fill('45.50');
    await page.getByRole('button', { name: /create/i }).click();
  });

  test('closes dialog', async () => {
    await expect(dialog.self).not.toBeVisible();
  });

  test('shows success toast', async () => {
    await expect(page.getByText(/transaction created/i)).toBeVisible();
  });
});
```

### 2. Use Semantic Selectors — with Exact Names

Prefer role-based and label-based selectors, and keep button names exact
(hard-won rule 2):

```typescript
// Good
await page.getByRole('button', { name: 'Add Transaction', exact: true }).click();
await page.getByRole('heading', { level: 1, name: 'Transactions' }).waitFor();
await page.getByLabel('Email').fill('user@example.com');

// Bad
await page.locator('.btn-primary').click();
await page.getByRole('button', { name: /add/i }).click(); // hits sidebar "Quick add"/"Add"
```

### 3. Use Serial Mode for Shared-Page Specs

A spec that opens one `page` in `beforeAll` and lets later tests build on its
state must run in serial mode (most specs do). Short stateless specs that use
the built-in `page` fixture per test (`pwa/offline`, `auth/reset-password`,
`smoke/smoke`) don't need it:

```typescript
test.describe.configure({ mode: 'serial' });
```

### 4. Block Service Workers

The app is a PWA; always block service workers when creating browser contexts
to prevent caching interference:

```typescript
context = await browser.newContext({
  serviceWorkers: 'block',
  storageState: AUTH_STATE_PATH,
});
```

### 5. Mock APIs Before Navigation

Set up all route mocks **before** calling `page.goto()`:

```typescript
// Good
await apiMock.mockCategories(mockCategories);
await apiMock.mockTransactions(mockTransactions);
await page.goto('/transactions');

// Bad
await page.goto('/transactions');
await apiMock.mockTransactions(mockTransactions); // Too late, requests already fired
```

### 6. Wait for Page Ready State

After navigation, wait for a visible landmark element before interacting:

```typescript
await page.goto('/transactions');
await page.getByRole('heading', { level: 1, name: 'Transactions' })
  .waitFor({ state: 'visible' });
// For tables:
await page.getByRole('table').waitFor({ state: 'visible' });
```

### 7. Avoid Boolean Flags

Assert directly on elements instead of tracking state with variables:

```typescript
// Bad
let dialogOpened = false;
test.beforeAll(async () => {
  await page.getByRole('button', { name: 'Open' }).click();
  dialogOpened = true;
});
test('opens dialog', () => { expect(dialogOpened).toBe(true); });

// Good
test.beforeAll(async () => {
  await page.getByRole('button', { name: 'Open' }).click();
});
test('opens dialog', async () => {
  await expect(page.getByRole('dialog')).toBeVisible();
});
```

### 8. Use Multiple Mock Records

Provide multiple records in initial mocks instead of reloading the page:

```typescript
// Good — all scenarios covered by one mock set
const mockTransactions = [
  { id: 't1', title: 'Grocery shopping', ... },
  { id: 't2', title: 'April Salary', ... },
  { id: 't3', title: 'Future planned expense', ... },
];
```

### 9. Scope Request Data to Describe Blocks

Capture network request data close to where assertions occur:

```typescript
test.describe('when user creates a transaction', () => {
  let requestBody: Record<string, unknown>;

  test.beforeAll(async () => {
    const [request] = await Promise.all([
      page.waitForRequest('**/api/transactions'),
      page.getByRole('button', { name: /create/i }).click(),
    ]);
    requestBody = request.postDataJSON();
  });

  test('sends correct amount', () => {
    expect(requestBody.amount).toBe(45.5);
  });
});
```

### 10. Clean Up Resources

Always close the browser context in `afterAll`:

```typescript
test.afterAll(async () => {
  await context.close();
});
```

### 11. Use Shared Types in Mock Data

Import enums from `@arcula/shared-types` for type-safe mock data:

```typescript
import { TransactionType, TransactionStatus } from '@arcula/shared-types';

const mockTransactions = [
  {
    id: 't1',
    title: 'Grocery shopping',
    amount: 150.0,
    type: TransactionType.EXPENSE,
    status: TransactionStatus.PAID,
    date: '2026-04-05',
    category: { id: 'cat-1', name: 'Food' },
  },
];
```

### 12. Use Direct Array Access for Mock Data

Access mock data by index instead of `.find()` for deterministic tests:

```typescript
// Good
const selectedTransaction = mockTransactions[0];
const row = page.getByRole('row').filter({ hasText: selectedTransaction.title });
```

---

## Common Patterns

### Stateful Route Mocks (mutations + refetch)

React Query invalidates and refetches after mutations. A static mock would
return stale data, so make the mock **stateful**: the mutation handler updates
an in-memory collection, and subsequent GETs serve the updated state. From
`purchase-wishlist/reorder-purchase-wishlist.spec.ts`:

```typescript
let currentItems = mockWishlistItems.map((item) => ({ ...item }));
await page.route('**/api/purchase-wishlist**', (route) => {
  const request = route.request();
  if (request.method() === 'PATCH' && request.url().includes('/reorder')) {
    const { orderedIds } = request.postDataJSON() as { orderedIds: string[] };
    currentItems = currentItems.map((item) => ({
      ...item,
      position: orderedIds.indexOf(item.id),
    }));
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  }
  // GET (including the post-invalidation refetch) serves current state
  return route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(currentItems),
  });
});
```

One `page.route` handles both the mutation and the list GET because the
pattern matches both URLs — branch on method/path inside the handler.

### Real Pointer Drag for dnd-kit

dnd-kit's pointer sensor has an activation distance, so a plain `dragTo()`
does not trigger it. Drive the mouse manually: press, move a few pixels past
the activation distance, then travel to the target with `steps`, and capture
the resulting request:

```typescript
const handles = page.getByRole('button', { name: 'Drag to reorder' });
const sourceBox = (await handles.nth(1).boundingBox())!;
const targetBox = (await handles.nth(0).boundingBox())!;

const reorderRequestPromise = page.waitForRequest(
  (request) =>
    request.url().includes('/api/purchase-wishlist/reorder') &&
    request.method() === 'PATCH',
);

await page.mouse.move(sourceBox.x + sourceBox.width / 2, sourceBox.y + sourceBox.height / 2);
await page.mouse.down();
// Exceed the pointer sensor's activation distance before heading to the target.
await page.mouse.move(sourceBox.x + sourceBox.width / 2, sourceBox.y + sourceBox.height / 2 - 10, { steps: 5 });
await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2, { steps: 15 });
await page.mouse.up();

const reorderRequest = await reorderRequestPromise;
expect(reorderRequest.postDataJSON()).toEqual({ orderedIds: ['wish-3', 'wish-2', 'wish-1'] });
```

Then assert the UI reflects the new order — the stateful mock above keeps the
post-mutation refetch consistent.

### Form Validation

```typescript
test.describe('when amount is negative', () => {
  test.beforeAll(async () => {
    await form.textInputFor('Amount').fill('-100');
    await form.textInputFor('Amount').blur();
  });

  test('displays validation error', async () => {
    await expect(page.getByText(/positive/i)).toBeVisible();
  });

  test.afterAll(async () => {
    await form.textInputFor('Amount').fill('100.00');
  });
});
```

### Table Verification

```typescript
test('displays correct column headers', async () => {
  const headers = page.getByRole('columnheader');
  await expect(headers.nth(0)).toContainText('Title');
  await expect(headers.nth(1)).toContainText('Amount');
});

test('displays transaction data in BRL format', async () => {
  const firstRow = page.getByRole('row').nth(1);
  await expect(firstRow.getByRole('cell').nth(0)).toHaveText('Grocery shopping');
  await expect(firstRow.getByRole('cell').nth(1)).toHaveText(/R\$/);
});
```

### Auth-Protected Routes

```typescript
test.describe('when unauthenticated user tries to access a route', () => {
  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ serviceWorkers: 'block' }); // No storageState
    page = await context.newPage();
    await page.goto('/transactions');
  });

  test('redirects to login page', async () => {
    await expect(page).toHaveURL(/\/login/);
  });

  test.afterAll(async () => {
    await context.close();
  });
});
```

### Dashboard with Multiple API Mocks

The dashboard fetches several endpoints; mock all of them before navigating to
`/`:

```typescript
test.beforeAll(async ({ browser }) => {
  context = await browser.newContext({ serviceWorkers: 'block', storageState: AUTH_STATE_PATH });
  page = await context.newPage();
  apiMock = new ApiMock(page);

  await apiMock.mockCategories([]);
  await apiMock.mockTransactions([]);
  await apiMock.mock('**/api/summary**', mockSummary);           // GET /api/summary?month=
  await apiMock.mock('**/api/summary/trend**', []);              // after the broad one
  await apiMock.mock('**/api/investments/summary**', mockInvestmentSummary);

  await page.goto('/');
  await page.getByRole('heading', { name: /dashboard/i }).first()
    .waitFor({ state: 'visible' });
});
```

### Navigation Verification

```typescript
test.describe('when user navigates to transactions', () => {
  test.beforeAll(async () => {
    await sidebar.navigateTo('Transactions');
  });

  test('navigates to transactions page', async () => {
    await expect(page).toHaveURL(/\/transactions/);
  });

  test('displays transactions heading', async () => {
    await expect(page.getByRole('heading', { name: /transactions/i })).toBeVisible();
  });
});
```

---

## Creating New Fixtures / Page Objects

When adding a fixture or page object, follow this pattern:

```typescript
// fixtures/my-fixture.ts (or page-objects/my-page.ts)
import { Page, Locator } from '@playwright/test';

export class MyFixture {
  constructor(private readonly page: Page) {}

  get self(): Locator {
    return this.page.getByRole('...');
  }

  async doAction() {
    // Encapsulate multi-step interactions
  }
}
```

Then export from the matching `index.ts`:

```typescript
export { MyFixture } from './my-fixture';
```

Fixtures wrap generic UI mechanics (forms, dialogs, auth, API mocking); page
objects wrap page-specific landmarks and journeys (list pages, dashboard,
sidebar).

---

## Summary

1. **`{ locale: 'en-US' }`** on any manual `browser.newContext()` in setup code
2. **Exact button names** — never `/add|new|create/i`; the sidebar's "Quick add"/"Add" match first
3. **Serial mode** — specs that share one page through `beforeAll` use `test.describe.configure({ mode: 'serial' })`
4. **Storage state** — authenticated tests reuse `AUTH_STATE_PATH` from global setup (mock API on :3001, no real backend needed)
5. **Mock before navigate** — set up `ApiMock` routes before `page.goto()`, broad patterns first (the last-registered match wins); make mocks **stateful** when the spec mutates data
6. **Actions in beforeAll, assertions in test** — clean separation
7. **Semantic selectors** — `getByRole`, `getByLabel`, `getByText` over CSS selectors
8. **Reuse helpers** — fixtures (`Form`, `Dialog`, `ApiMock`, `Login`) and page objects (`ListPagePO`, `DashboardPO`, `SidebarPO`); `MonthSelector` (also via `DashboardPO.monthSelector()`) for the month control
9. **User-centric naming** — describe = "when...", test = "sees..." / "displays..."
10. **Block service workers** — always `{ serviceWorkers: 'block' }` in contexts (the app is a PWA)
11. **dnd-kit drags** — real mouse moves past the activation distance, with `steps`, plus `waitForRequest` for the payload
12. **Clean up** — always `context.close()` in `afterAll`
