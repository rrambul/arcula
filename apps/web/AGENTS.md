# apps/web — Next.js 15 Frontend

## OVERVIEW

Arcula's web app: Next.js 15 (App Router, React 19) on port 3000 (`next dev --turbopack --port 3000`). Feature-based architecture with React Query v5 for server state, zustand stores in `src/lib/stores/` for shared client state (selected month, app-wide dialogs, persisted preferences), shadcn/ui (Radix) + Tailwind v4 for components, Supabase SSR for auth, next-intl for i18n (en + pt-BR, default pt-BR). Icons are `@tabler/icons-react` (outline, 2px stroke) — NOT lucide or Phosphor. Also wired: PostHog analytics, Sentry, PWA (manifest + service worker), sonner toasts, next-themes dark mode.

Root `CLAUDE.md` holds the frontend rules at length (state, dialogs, forms, mutation errors, file organization, release versioning). This file maps where things live and the gotchas specific to `apps/web`.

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

`features/installments/` is the reference shape. Not every feature is CRUD-shaped: AI features expose a single card or panel rendered inside `AiCardShell`; guides, changelog, legal, notifications and projection have no `api/` dir (content-driven, or built on other features' hooks).

## WHERE TO LOOK

| Task | Location | Notes |
|------|----------|-------|
| New feature | `src/features/<name>/` | Follow template, export from index.ts |
| New page route | `src/app/(dashboard)/<name>/page.tsx` | Import from feature barrel |
| Add sidebar link | `src/components/layout/sidebar.tsx` (`navGroups`) | Groups Overview/Money/Plan/Setup; labels from the `nav` namespace. The mobile bottom nav has its own short list in `sidebar-bottom-nav.tsx` |
| API hooks | `src/features/<name>/api/` | React Query with `apiClient` |
| UI primitives | `src/components/ui/` | shadcn/ui primitives (don't restyle them in place) plus shared project components: `AiCardShell`, `StatTile`, `FigureTile`, `FieldError`, `ConfirmDeleteDialog`, `ResponsiveDialog`, `EmptyState`, `PageHeader`, `SortableTableHeader`, … |
| Charts | `src/components/charts/` | Recharts. Import them through `lazy-charts.tsx` (`next/dynamic`, `ssr: false`, sized `ChartSkeleton` placeholders): Recharts is ~95 kB gzipped |
| Dashboard cards | `src/app/(dashboard)/page.tsx` + `src/components/dashboard/` | Home composes feature cards; `use-prefetch-dashboard-cards.ts` starts their requests in parallel |
| Shared page state hooks | `src/lib/` | `use-dialog-state.ts`, `use-patch-state.ts`, `use-table-sort.ts`, `use-current-user-id.ts` |
| Auth middleware | `src/middleware.ts` + `src/lib/supabase/middleware.ts` | Unauthenticated users land on `/welcome`; also stamps `x-pathname` for the root layout |
| API client | `src/lib/api-client.ts` (+ `api-error.ts`) | Typed fetch wrapper, auto-injects Supabase token + `/api` prefix, throws `ApiError` with the `x-request-id` |
| Translations | `messages/en.json` + `messages/pt-BR.json` | Locale resolution in `src/i18n/` (`config.ts`, `request.ts`); parity enforced by `src/lib/messages-parity.test.ts` |
| Per-route message trimming | `src/lib/route-shell.ts` | `clientMessagesFor` sends `/welcome` only the root-island namespaces. Read its two rules before adding a route |
| Sign-out cleanup | `src/lib/clear-user-data.ts` + `SessionCleanupProvider` | Clears the React Query cache and the `arcula:ai:` localStorage entries on any `SIGNED_OUT` |
| Analytics | `src/lib/analytics.ts` + `src/components/providers/analytics-provider.tsx` | PostHog |
| Changelog | `src/features/changelog/changelog-data.ts` | See release convention below |
| App version | `src/lib/app-version.ts` | `NEXT_PUBLIC_APP_VERSION` injected from package.json in next.config.ts |
| Security headers | `src/lib/security-headers.ts` | Applied from next.config.ts |
| Sentry PII scrubbing | `src/lib/sentry-scrub.ts` | Used by the `sentry.*.config.ts` files |

## CONVENTIONS

- **i18n**: every user-facing string goes through `useTranslations` (next-intl) with keys in BOTH `messages/en.json` and `messages/pt-BR.json`. Locale is negotiated server-side in `src/i18n/request.ts`: `locale` cookie, else `Accept-Language`, else `pt-BR` (Brazil-first default).
- **Release convention**: whenever user-facing changes ship, bump `apps/web/package.json` version AND prepend a matching entry (with `en` + `pt` text) to `src/features/changelog/changelog-data.ts`, using `nextVersion()` for the number — `changelog-version.test.ts` fails if they diverge (rules in root CLAUDE.md). The mobile app copies these entries into its own `changelog-data.ts`.
- **React Query keys**: array format `["<resource>"]`, `["<resource>", id]`. Mutations invalidate related keys; transaction mutations must also invalidate `["summary"]`.
- **API calls**: always via `apiClient` (never raw fetch). Handles auth token + `/api` prefix.
- **AI hooks**: use `usePersistedAi` from `src/lib/use-persisted-ai.ts` — generate-on-demand (never auto-fetch; the card calls `refetch()`), result persisted to localStorage under `arcula:ai:<userId>:<feature>:<month>:<locale>`. Used by insights, health-score, anomalies, cashflow, budget-recommendations and review.
- **Form pattern**: React Hook Form + Zod resolver, no casts. Schemas with `.default(...)`: `useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>`.
- **Icons**: `@tabler/icons-react`, often import-aliased to lucide-style names (`IconTrendingUp as TrendingUp`). Outline, 2px stroke by default; `stroke={2.5}` for bold, `IconXFilled` for solid. Tabler's default size is 24px, so a `.tabler-icon[width="24"]` rule in `globals.css` sizes an icon without its own size to `1em`.
- **Toasts**: sonner (`Toaster` mounted in root layout). Failed mutations are toasted once, globally, by `QueryProvider`'s `MutationCache.onError` — never add `toast.error` in `onError`; opt a mutation out with `meta: { suppressErrorToast: true }` when it shows its own message. Wrap `await mutateAsync()` in try/catch (empty catch, commented).
- **Route groups**: `(dashboard)` for the authenticated sidebar shell (wrapped in `OnboardingGate`), `(auth)` for login/signup/forgot-password/update-password.
- **Styling**: Tailwind CSS v4 + `cn()` utility from `src/lib/utils.ts`.
- **Feature layout**: `api/` hooks, `components/` with one component per file (`<feature>-<part>.tsx`), `lib/` pure helpers with tests, `index.ts` barrel. The list/page component keeps state, data and layout only. Rules in CLAUDE.md "File and component organization".

## PROVIDERS & GLOBAL WIRING

Root layout (`src/app/layout.tsx`) nests: `NextIntlClientProvider` → `ThemeProvider` → `QueryProvider` → `SessionCleanupProvider` → `AnalyticsProvider` → `IconProvider`, with `Toaster` and `CookieConsent` as siblings inside `ThemeProvider`. All providers live in `src/components/providers/` (plus `currency-provider.tsx`). The layout reads the pathname from the `x-pathname` header (`route-shell.ts`) to trim the message catalog and pick document vs inner-container scrolling.

- **PostHog** (`src/lib/analytics.ts`): no-op without `NEXT_PUBLIC_POSTHOG_KEY`; capture is opt-in, gated on cookie consent.
- **Sentry**: `sentry.{client,edge,server}.config.ts`, enabled only when `NEXT_PUBLIC_SENTRY_DSN` is set; `next.config.ts` wraps `withSentryConfig(withNextIntl(...))`.
- **PWA**: `src/app/manifest.ts`, `public/sw.js` registered by `src/components/pwa/pwa.tsx` (mounted in the dashboard layout; also handles the install prompt), `/offline` fallback page, `/pwa-icon/[size]` generated icons.
- **SEO/public assets**: `robots.ts`, `sitemap.ts`, `opengraph-image.tsx`, `icon.svg`/`apple-icon.tsx` in `src/app/`.

## ROUTES & FEATURES

28 feature dirs under `src/features/`:

| Feature | Surface | Notes |
|---------|---------|-------|
| transactions | `/transactions` + dashboard | Recurring groups, month selector, view reducer in `lib/transaction-view.ts`, monthly PDF report, receipt-scan in form dialog (the photo is downscaled in a Web Worker before upload: `lib/prepare-receipt.ts`) |
| categories | `/categories` | CRUD with icons and colors |
| credit-cards | `/credit-cards` | Limit tracking |
| installments | `/installments` | Purchase splitting across months; planned purchases, confirm, reschedule, bulk-edit parcelas |
| investments | `/investments` | Movements/contributions, CDI yield summary |
| funds | `/funds` | UI label "Goals" |
| purchase-wishlist | `/purchase-wishlist` | Month buckets + drag-to-reorder (dnd-kit), schedule an item as a planned expense, `WishlistActionsProvider` |
| budget-groups | `/budget-groups` + dashboard card | UI label "Budgets"; per-month target overrides |
| allowance | Dashboard card + wishlist | Pay-yourself-first spending allowance |
| commitments | Dashboard card | Share of upcoming income locked into parcelas and recurring bills |
| projection | `/projection` | Savings projection from the trend summary, wishlist and goals (`lib/projection.ts`); no API of its own |
| review | `/review` | AI Review page: the month's AI cards (insights, health score, anomalies, cashflow) + the six-month financial review, `usePersistedAi`; "Generate all" bumps `requestMonthlyReview()` |
| import | `/import` | Statement import wizard (reducer in `lib/import-wizard.ts`) + review table |
| chat | `/chat` | AI assistant (locale-aware): saved threads, memories dialog, proposed-action confirm cards; conversation reducer from shared-utils |
| insights, health-score, anomalies, cashflow | Cards on `/review` (moved off the dashboard in 0.17.0) | AI, generate-on-demand via `usePersistedAi` |
| budget-recommendations | Card on `/budget-groups` | AI |
| guides | `/learn` + coachmark tour + help button | Content in `guide-content.ts`; tour provider in `features/guides/tour/` |
| changelog | `/changelog` + "What's new" badge | `use-unseen-changelog` |
| notifications | Bell in the sidebar account menu | |
| feedback | Sidebar menu item + dialog | |
| onboarding | `/onboarding` wizard + `OnboardingGate` | Outside the sidebar shell |
| profile | `/settings` | Display name, currency, export, delete account; hosts the Google Drive section |
| google-drive | Section on `/settings` + `/settings/google-drive/callback` | Connect, sync now, auto-sync toggle, disconnect |
| marketing | `/welcome` | Public landing page (unauthenticated redirect target), Server Component |
| legal | `/privacy`, `/terms` | Public |

Other top-level routes: `/auth/callback` (Supabase), `/offline`, `not-found.tsx`, `global-error.tsx`, `(dashboard)/error.tsx`.

## TESTING

- **Unit**: Vitest + Testing Library in happy-dom, colocated `.test.ts(x)` next to source. Assert with jest-dom matchers (`toBeInTheDocument()`, not `toBeDefined()`); types come from `vitest.d.ts`.
- **Global mocks** (`vitest.setup.ts`): `zustand` (`__mocks__/zustand.ts` resets every store after each test), `next-themes`, `@/hooks/use-mobile`, `next-intl` (serves real `messages/en.json` with an ICU-plural shim), the guides tour provider (`@/features/guides/tour/tour-provider`), and `@/lib/supabase/client` (null session). Override per-test with `vi.mocked()`; use `vi.unmock()` when testing the real module.
- **Shared test utils** (`src/test-utils/`): factories (`makeCategory`, `makeTransaction`, `makeCreditCard`, `makeFund`, `makeInvestment`, `makeInvestmentMovement`, `makeInstallmentPurchase`, `makeWishlistItem`, `makeCdiYield`, `makeBudgetGroupMonthlyTarget`, `makeMonthTrendItem`, `makeBudgetGroup`, `makeAllowance`), query/mutation stubs (`useQueryStub`, `useQueryLoadingStub`, `useQueryErrorStub`, `useMutationStub`), and `createQueryWrapper()` for hook tests. `renderMutationHook` (`src/test-utils/invalidation.tsx`, not in the barrel) pins the exact keys a mutation invalidates. `vi.mock()` calls stay inline in each test file (hoisting). Mock `@arcula/shared-utils` by spreading `importOriginal()`, not with a partial object.
- **Coverage** (`vitest.config.ts`): v8 over `src/**` (pages under `src/app/`, i18n setup, middleware, Supabase glue, providers, auth components, legal and a few UI primitives excluded — they're E2E territory). Thresholds: statements 81, branches 75, functions 75, lines 84 — 75 is the hard floor on every metric; statements/lines are ratchets, raise them as gaps close.
- **E2E**: Playwright in `integration-tests/` — 36 spec files (~168 tests), NOT run in CI; run locally with `pnpm test:e2e` (starts `pnpm run dev` itself and reuses a running server outside CI — kill a stale one on 3000 first). Auth uses a local mock Supabase server (`integration-tests/mock-supabase-server.ts`, port taken from `NEXT_PUBLIC_SUPABASE_URL`). `global-setup.ts` must create its browser context with `{ locale: 'en-US' }` — a system pt-BR locale breaks the English label selectors. Fixtures: `Login`, `Form`, `Dialog`, `ApiMock`, `MonthSelector`; page objects: `SidebarPO`, `ListPagePO`, `DashboardPO`. Known flake sources: loose button selectors (e.g. `/add/i`) also match the sidebar's "Quick add"/"Add" buttons — use exact accessible names like `{ name: 'Add Investment', exact: true }`; `getByLabel(/regex/)` can also match a page header's help button, whose aria-label is the help text — scope form fields to `dialog.self`; a page with a coachmark tour (import, installments) needs `arcula:guides:tours-seen` set in an init script or its overlay swallows clicks. Patterns: `/playwright-patterns` skill.
