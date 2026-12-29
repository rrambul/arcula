# apps/web — Next.js 15 Frontend

## OVERVIEW

Arcula's web app: Next.js 15 (App Router, React 19) on port 3000 (`next dev --turbopack --port 3000`). Feature-based architecture with React Query v5 for server state, zustand stores in `src/lib/stores/` for shared client state (selected month, app-wide dialogs, persisted preferences), shadcn/ui (Radix) + Tailwind v4 for components, the API's built-in auth (access token in memory, refresh token in an httpOnly cookie), next-intl for i18n (en + pt-BR, default pt-BR). Icons are `@tabler/icons-react` (outline, 2px stroke) — NOT lucide or Phosphor. Also wired: optional Sentry/GlitchTip, PWA (manifest + versioned service worker, offline reading), sonner toasts, next-themes dark mode. No analytics, no cookie banner, no public marketing or legal pages: every page but the sign-in pages needs an account, and `robots.ts` disallows all crawlers.

The browser only ever talks to this origin: `next.config.ts` rewrites `/api/*` to `API_INTERNAL_URL` (`src/lib/auth/api-origin.ts`, default `http://localhost:3001`; the Docker image is built with `http://api:3001`). Next reads it at build time, and `turbo.json` passes it to the build.

Root `CLAUDE.md` holds the frontend rules at length (state, dialogs, forms, mutation errors, session, file organization, release versioning). This file maps where things live and the gotchas specific to `apps/web`.

## FEATURE TEMPLATE

```
features/<name>/
├── api/
│   └── use-<name>.ts          # React Query hooks: use<Entities>, useCreate<Entity>, useUpdate<Entity>, useDelete<Entity>
├── components/                 # One component per file: <name>-<part>.tsx
│   ├── <name>-list.tsx         # Page-level component: state, data hooks, layout
│   └── <name>-form-dialog.tsx  # Create/edit dialog with React Hook Form + Zod
├── lib/                        # Pure helpers (totals, filters, payloads, reducers) + colocated tests
└── index.ts                    # Barrel export
```

`features/installments/` is the reference shape. Not every feature is CRUD-shaped: AI features expose a single card or panel rendered inside `AiCardShell`; guides, changelog, notifications, feedback and projection have no `api/` dir (content-driven, or built on other features' hooks).

## WHERE TO LOOK

| Task | Location | Notes |
|------|----------|-------|
| New feature | `src/features/<name>/` | Follow template, export from index.ts |
| New page route | `src/app/(dashboard)/<name>/page.tsx` | Import from feature barrel |
| Add sidebar link | `src/components/layout/sidebar.tsx` (`navGroups`) | Groups Overview/Money/Plan; Setup (`setupNavGroup`: Categories, Import) sits in the account fold above Settings; labels from the `nav` namespace. The mobile bottom nav has its own short list in `sidebar-bottom-nav.tsx` |
| API hooks | `src/features/<name>/api/` | React Query with `apiClient` |
| UI primitives | `src/components/ui/` | shadcn/ui primitives (don't restyle them in place) plus shared project components: `AiCardShell`, `StatTile`, `FigureTile`, `FieldError`, `ConfirmDeleteDialog`, `ResponsiveDialog`, `EmptyState`, `PageHeader`, `SortableTableHeader`, … |
| Charts | `src/components/charts/` | Recharts. Import them through `lazy-charts.tsx` (`next/dynamic`, `ssr: false`, sized `ChartSkeleton` placeholders): Recharts is ~95 kB gzipped |
| Dashboard cards | `src/app/(dashboard)/page.tsx` + `src/components/dashboard/` | Home composes feature cards; `use-prefetch-dashboard-cards.ts` starts their requests in parallel |
| Shared page state hooks | `src/lib/` | `use-dialog-state.ts`, `use-patch-state.ts`, `use-table-sort.ts`, `use-current-user-id.ts` |
| Session | `src/lib/auth/session.ts` | Access token in module memory; `refreshSession()` (single flight per tab, Web Lock across tabs; retries a 5xx, a network error or a lost race with a short backoff that honours `Retry-After` within a 7 s budget, times each request out after 20 s, answers the last failure for a 10 s cool-down without sending, and signs out only on another 401), `getAccessToken()`, `setSession`, `clearSession` (tells other tabs via `BroadcastChannel`), `subscribe` |
| Auth calls | `src/lib/auth/auth-api.ts` | `fetchAuthStatus`, `setupAdmin`, `signUp`, `signIn`, `signOut`, `requestPasswordReset`, `confirmPasswordReset`, `changePassword`; `src/lib/sign-out.ts` signs out and clears local data |
| Current user / instance status | `src/lib/auth/use-auth-user.ts`, `use-auth-status.ts` | `useAuthUser()` (null when signed out), `useAuthStatus()` (`needsSetup`, `signupOpen`, `emailEnabled`) |
| Route protection | `src/middleware.ts` + `src/lib/auth/route-guard.ts` | `decideRoute`: no `arcula_refresh` cookie → `/login` (or `/setup` while the install has no account; a "setup done" answer is cached a minute); with the cookie, the auth pages redirect to `/`. `/update-password` is reachable either way. `/api`, PWA assets and `/offline` pass |
| Auth pages | `src/app/(auth)/` + `src/components/auth/` | login, signup (`?invite=`), setup (first account = admin), `invite/[token]` (redirects to `/signup?invite=`), forgot-password (mails a link when SMTP is on, else says to ask the admin), update-password (`?token=`). Shared form error keys: `authErrorKey` in `src/lib/auth-forms.ts` |
| API client | `src/lib/api-client.ts` (+ `api-error.ts`) | Same-origin fetch to `/api`, Bearer token from the session, one refresh + retry on 401, throws `ApiError` with the `x-request-id` |
| Translations | `messages/en.json` + `messages/pt-BR.json` | Locale resolution in `src/i18n/` (`config.ts`, `request.ts`); parity enforced by `src/lib/messages-parity.test.ts` |
| Sign-out cleanup | `src/lib/clear-user-data.ts` + `SessionCleanupProvider` | Clears the React Query cache, the `arcula:ai:` and `arcula:user:` localStorage entries and the service worker's data cache whenever the session ends (also in another tab) |
| PWA | `src/app/sw.js/route.ts`, `src/lib/pwa/`, `src/components/pwa/`, `src/app/manifest.ts` | See PROVIDERS & GLOBAL WIRING |
| Changelog | `src/features/changelog/changelog-data.ts` | See release convention below |
| App version | `src/lib/app-version.ts` | `NEXT_PUBLIC_APP_VERSION` injected from package.json in next.config.ts; `IS_BETA` |
| Security headers | `src/lib/security-headers.ts` | Applied from next.config.ts |
| Sentry PII scrubbing | `src/lib/sentry-scrub.ts` | Used by the `sentry.*.config.ts` files |

## CONVENTIONS

- **i18n**: every user-facing string goes through `useTranslations` (next-intl) with keys in BOTH `messages/en.json` and `messages/pt-BR.json`. Locale is negotiated server-side in `src/i18n/request.ts`: `locale` cookie, else `Accept-Language`, else `pt-BR` (Brazil-first default).
- **Release convention**: whenever user-facing changes ship, bump `apps/web/package.json` version AND prepend a matching entry (with `en` + `pt` text) to `src/features/changelog/changelog-data.ts`, using `nextVersion()` for the number — `changelog-version.test.ts` fails if they diverge (rules in root CLAUDE.md).
- **React Query keys**: array format `["<resource>"]`, `["<resource>", id]`. Mutations invalidate related keys; transaction mutations must also invalidate `["summary"]`. Queries run `networkMode: "offlineFirst"` and mutations `networkMode: "always"` (`query-provider.tsx`): offline, reads come from the service worker's copy and writes fail at once.
- **API calls**: always via `apiClient` (never raw fetch). It handles the token, the refresh and the `/api` prefix. The auth calls in `lib/auth/auth-api.ts` are the only other `fetch` to `/api`.
- **Tokens**: never store a token in localStorage or a readable cookie. The refresh cookie is httpOnly; the access token lives only in `session.ts`.
- **AI hooks**: use `usePersistedAi` from `src/lib/use-persisted-ai.ts` — generate-on-demand (never auto-fetch; the card calls `refetch()`), result persisted to localStorage under `arcula:ai:<userId>:<feature>:<month>:<locale>`. Used by insights, health-score, anomalies, cashflow, budget-recommendations and review. The first time a user sees AI on, `AiDataNotice` (features/ai-status) says where the data goes; it asks again when the provider or host changes.
- **Form pattern**: React Hook Form + Zod resolver, no casts. Schemas with `.default(...)`: `useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>`.
- **Icons**: `@tabler/icons-react`, often import-aliased to lucide-style names (`IconTrendingUp as TrendingUp`). Outline, 2px stroke by default; `stroke={2.5}` for bold, `IconXFilled` for solid. Tabler's default size is 24px, so a `.tabler-icon[width="24"]` rule in `globals.css` sizes an icon without its own size to `1em`.
- **Toasts**: sonner (`Toaster` mounted in root layout). Failed mutations are toasted once, globally, by `QueryProvider`'s `MutationCache.onError` — never add `toast.error` in `onError`; opt a mutation out with `meta: { suppressErrorToast: true }` when it shows its own message. Wrap `await mutateAsync()` in try/catch (empty catch, commented).
- **Route groups**: `(dashboard)` for the signed-in sidebar shell (wrapped in `OnboardingGate`), `(auth)` for login/signup/setup/invite/forgot-password/update-password.
- **Admin-only UI**: the Users page (`/settings/users`, `features/admin`) and the Settings "users" section show only to an admin (`useAuthUser()?.role`); the API enforces it anyway with `@AdminOnly()`.
- **Styling**: Tailwind CSS v4 + `cn()` utility from `src/lib/utils.ts`.
- **Feature layout**: `api/` hooks, `components/` with one component per file (`<feature>-<part>.tsx`), `lib/` pure helpers with tests, `index.ts` barrel. The list/page component keeps state, data and layout only. Rules in CLAUDE.md "File and component organization"; `pnpm check:size` fails on a file over 300 lines that is not on its recorded lists.

## PROVIDERS & GLOBAL WIRING

Root layout (`src/app/layout.tsx`) nests: `NextIntlClientProvider` → `ThemeProvider` → `QueryProvider` → `SessionCleanupProvider`, with `Toaster` as a sibling inside `ThemeProvider`. The dashboard layout (`src/app/(dashboard)/layout.tsx`) adds `TourProvider`, the `Sidebar`, `CurrencyProvider`, `BetaNotice`, `OnboardingGate`, the app-wide `NewTransactionDialog`, `Pwa`, `AiDataNotice` and `GuideDeepLink`. Providers live in `src/components/providers/` (currency, query, session-cleanup, theme).

- **Sentry**: `sentry.{client,edge,server}.config.ts`, enabled only when `NEXT_PUBLIC_SENTRY_DSN` is set (a build arg in the Dockerfile); `next.config.ts` wraps `withSentryConfig(withNextIntl(...))`.
- **PWA**: `src/app/manifest.ts` (with shortcuts to add a transaction and open the list), the service worker served by `src/app/sw.js/route.ts` from `src/lib/pwa/service-worker-source.ts` (cache names carry the app version, so each release installs a new worker; `/_next/static/*` cache first; `GET /api/*` except `/api/auth` and pages network first with the last copy kept; writes never cached or queued), registered by `src/lib/pwa/use-service-worker.ts` from `src/components/pwa/pwa.tsx`. `components/pwa/` also has the update prompt, install banner, the manual install steps for browsers without a prompt (iOS, Firefox on Android) and offline banner. `lib/pwa/data-cache.ts` empties the data cache on sign-out and before a sign-in. `/offline` is the fallback page; `/pwa-icon/[size]` and `apple-icon.tsx` generate icons.
- **Public assets**: `robots.ts` (disallow all), `icon.svg`/`apple-icon.tsx` in `src/app/`.

## ROUTES & FEATURES

29 feature dirs under `src/features/`:

| Feature | Surface | Notes |
|---------|---------|-------|
| transactions | `/transactions` + dashboard | Recurring groups, month selector, view reducer in `lib/transaction-view.ts`, monthly PDF report, receipt-scan in form dialog when AI has a vision model (the photo is downscaled in a Web Worker before upload: `lib/prepare-receipt.ts`) |
| categories | `/categories` | CRUD with icons and colors |
| credit-cards | `/credit-cards` | Limit tracking |
| installments | `/installments` | Purchase splitting across months; planned purchases, confirm, reschedule, bulk-edit parcelas |
| investments | `/investments` | Movements/contributions, CDI yield summary |
| funds | `/funds` | UI label "Goals" |
| purchase-wishlist | `/purchase-wishlist` | Month buckets + drag-to-reorder (dnd-kit), schedule an item as a planned expense, `WishlistActionsProvider` |
| purchase-lists | `/purchase-lists`, `/purchase-lists/[id]` | Lists of things to buy together, each plannable into one month as a wishlist entry |
| budget-groups | `/budget-groups` + dashboard card | UI label "Budgets"; per-month target overrides |
| allowance | Dashboard card + wishlist | Pay-yourself-first spending allowance |
| commitments | Dashboard card | Share of upcoming income locked into parcelas and recurring bills |
| projection | `/projection` | Savings projection from the trend summary, wishlist and goals (`lib/projection.ts`); no API of its own |
| review | `/review` | AI Review page: the month's AI cards (insights, health score, anomalies, cashflow) + the six-month financial review, `usePersistedAi`; "Generate all" bumps `requestMonthlyReview()` |
| import | `/import` | Statement import wizard (reducer in `lib/import-wizard.ts`) + review table |
| chat | `/chat` | AI assistant (locale-aware): saved threads, memories dialog, proposed-action confirm cards; conversation reducer from shared-utils |
| insights, health-score, anomalies, cashflow | Cards on `/review` | AI, generate-on-demand via `usePersistedAi` |
| budget-recommendations | Card on `/budget-groups` | AI |
| ai-status | `AiDataNotice` in the dashboard layout + `SettingsAiSection` | `useAiStatus()` over `GET /api/ai/status`: on/off, provider, host, local or not, models, vision |
| guides | `/learn` + coachmark tour + help button | Content in `guide-content.ts`; tour provider in `features/guides/tour/`. Tours never start on their own: `HelpButton` shows a `TourInvite` chip on a page with one, until taken or dismissed; Settings › Tips turns the chips off (`useFeatureToursEnabled`, per browser) |
| changelog | `/changelog` + "What's new" badge | `use-unseen-changelog` |
| notifications | Bell in the sidebar account menu | |
| feedback | Sidebar menu item | Only a link to the GitHub issues (`lib/issues-url.ts`); no feedback server |
| onboarding | `/onboarding` wizard + `OnboardingGate` | Outside the sidebar shell |
| profile | `/settings` | Sections (`lib/settings-sections.ts`): profile, users (admin only), language, tips, password, devices (signed-in sessions, first five until "Show all", sign out one or all others: `use-sessions.ts`), AI, Google Drive, data export, danger zone (delete account) |
| admin | `/settings/users` | Users (role, disable, delete, reset link), invites (create, copy the one-time link, delete), sign-up mode. Admin only |
| google-drive | Section on `/settings` + `/settings/google-drive/callback` | Connect, sync now, auto-sync toggle, disconnect |

Other top-level routes: `/offline`, `not-found.tsx`, `global-error.tsx`, `(dashboard)/error.tsx`.

## TESTING

- **Unit**: Vitest + Testing Library in happy-dom, colocated `.test.ts(x)` next to source. Assert with jest-dom matchers (`toBeInTheDocument()`, not `toBeDefined()`); types come from `vitest.d.ts`.
- **Global setup** (`vitest.setup.ts`): resets the session store after each test (`resetSessionForTests()`: each test starts signed out, not yet asked) and mocks `zustand` (`__mocks__/zustand.ts` resets every store after each test), `next-themes`, `@/hooks/use-mobile`, `next-intl` (serves real `messages/en.json` with an ICU-plural shim), and the guides tour provider (`@/features/guides/tour/tour-provider`). Override per-test with `vi.mocked()`; use `vi.unmock()` when testing the real module.
- **Shared test utils** (`src/test-utils/`): factories (`makeCategory`, `makeTransaction`, `makeCreditCard`, `makeFund`, `makeInvestment`, `makeInvestmentMovement`, `makeInstallmentPurchase`, `makeWishlistItem`, `makePurchaseList`, `makePurchaseListItem`, `makeCdiYield`, `makeBudgetGroupMonthlyTarget`, `makeMonthTrendItem`, `makeBudgetGroup`, `makeAllowance`), auth helpers in `auth.ts` (`makeAuthUser`, `makeAuthSession`, `makeManagedUser`, `makeInvite`, `makeSession`, `jsonResponse`, `stubWebLocks`/`restoreWebLocks`), query/mutation stubs (`useQueryStub`, `useQueryLoadingStub`, `useQueryErrorStub`, `useMutationStub`), and `createQueryWrapper()` for hook tests, and `renderWithUser(ui)` (render plus a user-event `user`; interactions go through user-event, never `fireEvent`). `renderMutationHook` (`src/test-utils/invalidation.tsx`, not in the barrel) pins the exact keys a mutation invalidates. `vi.mock()` calls stay inline in each test file (hoisting). Mock `@arcula/shared-utils` by spreading `importOriginal()`, not with a partial object.
- **Coverage** (`vitest.config.ts`): v8 over `src/**` (pages under `src/app/`, i18n setup, middleware, providers, auth components, Web Worker entries and a few UI primitives excluded — they're E2E territory; the middleware's rules are unit-tested in `lib/auth/route-guard.ts`). Thresholds: statements 81, branches 75, functions 75, lines 84 — 75 is the hard floor on every metric; statements/lines are ratchets, raise them as gaps close.
- **E2E**: Playwright in `integration-tests/` — 34 spec files (~170 tests); run locally with `pnpm test:e2e` (starts `next dev` itself and reuses a running server outside CI — kill a stale one on 3000 first; `E2E_PORT` moves it). CI's `e2e-smoke` job runs only the smoke set (`integration-tests/smoke/`, projects `smoke-desktop` and `smoke-phone` at 375 px, with axe checks). Auth uses a local mock API (`integration-tests/mock-api-server.ts`, started by `global-setup.ts` on the port of `API_INTERNAL_URL`, default 3001): it answers `/api/auth/*` and sets the `arcula_refresh` cookie; every data route is mocked per test in the browser, and anything unmocked that reaches the server gets a 500. A real API already on 3001 keeps the mock from starting and the authenticated specs are skipped. `global-setup.ts` must create its browser context with `{ locale: 'en-US' }` — a system pt-BR locale breaks the English label selectors. Fixtures: `Login`, `Form`, `Dialog`, `ApiMock`, `MonthSelector`; page objects: `SidebarPO`, `ListPagePO`, `DashboardPO`. Known flake sources: loose button selectors (e.g. `/add/i`) also match the sidebar's "Quick add"/"Add" buttons — use exact accessible names like `{ name: 'Add Investment', exact: true }`; `getByLabel(/regex/)` can also match a page header's help button, whose aria-label is the help text — scope form fields to `dialog.self`; coachmark tours never start on their own (a page with one, import and installments, shows a "Take the tour" chip by its help button instead), so no init script is needed to keep an overlay out of the way. Patterns: `/playwright-patterns` skill.
