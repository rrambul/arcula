# Arcula

A full-stack personal finance app for tracking spending, income, credit cards, installment purchases, budgets, savings goals, investments, and purchase wishlists on a monthly basis. Built for the Brazilian market — pt-BR is the default locale and BRL the default currency — with full English/Portuguese i18n. Ships as a web app (installable PWA) and an Expo mobile app.

## Features

- **Dashboard** — monthly overview with income/expense/balance cards, planned vs realized progress bars, budget usage, expense and income pie charts, trend chart, active vs planned investment comparison with CDI projections, the "still available to spend" allowance card, and the share of future income already committed to installments and recurring bills
- **AI Assistant** — chat about your finances; the assistant uses read-only tools to query your data, answers in your language, keeps saved conversations and remembered facts, and can only *propose* a change (create, edit, delete), which runs after you approve it
- **AI Review** — every on-demand AI read in one page: this month's insights, health score, anomalies and cashflow forecast, plus a review of the last 6 months (what happened, where it is heading, what to optimize and what to avoid)
- **Projection** — month-by-month savings projection after planned expenses and the wishlist, with and without CDI yield, compared with your goals
- **Transactions** — expenses and receivables with categories, status (planned/paid/received/overdue), recurring series, tags, AI category suggestion, receipt scanning (photo → prefilled transaction), and monthly CSV and PDF export
- **CSV Import** — bank statement import with AI column mapping, installment detection, and a preview → commit flow
- **Budgets** — budget groups over categories, investments, or goal deposits with a default monthly target and per-month overrides, plus AI budget recommendations
- **Credit Cards** — manage cards with closing/due dates and per-card spending views
- **Installment Purchases** — split purchases across months with automatic transaction generation; plan a purchase before you make it, reschedule the unpaid parcelas, or bulk-edit them
- **Goals (Cofrinhos)** — savings goals with targets, deadlines and contribution tracking
- **Investments** — active and planned investments with contribution/movement history (aporte, resgate, provento, marcação), liquidity and benchmark metadata, XIRR returns, and CDI yield projections from the live BCB rate
- **Purchase Wishlist** — prioritizable Short Term / Long Term wishlist with drag-and-drop reordering
- **Insights, Anomalies, Health Score & Cashflow Forecast** — computed from your data, with AI-written localized explanations
- **Notifications** — alert bell for overdue and upcoming transactions, with per-alert dismissal
- **Global Search** — search categories, goals, cards, and pages from the sidebar
- **Onboarding & Learning** — marketing landing page, guided onboarding, per-feature guides with coachmark tours, a Learn hub, and an in-app changelog
- **Feedback** — in-app feedback form (delivered to a configurable webhook)
- **Settings** — display name, currency, language (en / pt-BR), light/dark theme, password change, full JSON data export, account deletion, and a one-way sync of each month's transactions to Google Sheets in your Drive (see `docs/GOOGLE-DRIVE-SYNC.md`)
- **Backups** — daily snapshot of the database to private Supabase Storage (see `docs/BACKUP.md`)
- **Authentication** — Supabase Auth with email/password, password reset, route protection via middleware
- **PWA** — web app manifest, service worker, offline fallback page
- **Mobile App** — Expo/React Native app with dashboard, transactions, goals, and investments tabs plus chat, insights, budgets, installments, wishlist, notifications, search, biometric (Face ID) unlock, camera receipt scanning, and home-screen quick actions

## Tech Stack

| Layer | Technology |
|---|---|
| Monorepo | Turborepo + pnpm workspaces (pnpm 10) |
| Language | TypeScript 5.7+ (strict mode) |
| Web | Next.js 15 (App Router) + React 19 |
| Mobile | Expo SDK 56 + React Native 0.85 + expo-router |
| UI | Tailwind CSS v4 + shadcn/ui + Recharts + @tabler/icons-react + sonner toasts |
| i18n | next-intl (`en` + `pt-BR`, Brazil-first default) |
| State | TanStack React Query v5 (server state) + zustand (shared client state, web) |
| Forms | React Hook Form + Zod resolvers |
| Backend | NestJS 11 (DDD + Clean Architecture) |
| AI | Anthropic SDK (role-based models, overridable via env; AI features disable gracefully without an API key) |
| Database | PostgreSQL 16 via Supabase + Prisma 6 ORM |
| Auth | Supabase Auth (@supabase/ssr on web, @supabase/supabase-js on mobile) |
| Validation | Zod (shared between frontend and backend) |
| Observability | Sentry (web + API) + PostHog analytics |
| Theming | next-themes (light/dark) |
| Container | Docker + Docker Compose |
| CI | GitHub Actions (Node 22) |

## Project Structure

```
├── apps/
│   ├── web/                  # Next.js frontend (port 3000)
│   ├── api/                  # NestJS backend  (port 3001)
│   └── mobile/               # Expo React Native app
├── packages/
│   ├── database/             # Prisma schema, migrations & client
│   ├── shared-types/         # TypeScript interfaces & enums
│   ├── shared-validators/    # Zod schemas (used on both FE & BE)
│   └── shared-utils/         # Pure helpers shared by API, web and mobile (dates, currency, CDI, XIRR, installments, CSV)
├── docs/                     # Architecture, DB schema, backup, Google Drive sync, product northstars
├── docker-compose.yml
└── turbo.json
```

### Backend Architecture (NestJS)

Modules that own data follow a 4-layer DDD structure:

```
module/
├── domain/          # Entities + repository interfaces
├── application/     # Use cases (commands & queries), DAO interfaces for cross-table reads
├── infrastructure/  # Prisma repositories and DAOs, mappers, external services
└── presentation/    # REST controllers
```

Read-only and AI-backed modules (summary, allowance, commitments, insights, chat, …) have only the application and presentation layers. See `docs/ARCHITECTURE.md` and `CLAUDE.md` for the full rules.

### Frontend Architecture (Next.js)

Feature-based with barrel exports:

```
features/<feature>/
├── api/             # React Query hooks
├── components/      # Feature-specific UI
└── index.ts         # Public exports
```

Every user-facing string is translated in both `apps/web/messages/en.json` and `apps/web/messages/pt-BR.json`.

## Getting Started

### Prerequisites

- Node.js 20+ (CI runs 22)
- pnpm 10+
- PostgreSQL 16 (or use Docker)
- A [Supabase](https://supabase.com) project for auth and database

### Environment Variables

`.env.example` (repo root) lists the API, database and web variables; `apps/mobile/.env.example` lists the mobile ones. Each process reads the env file in its own directory: the API (Nest `ConfigModule`) reads `apps/api/.env`, Next.js reads `apps/web/.env.local`, the Prisma CLI (`pnpm db:migrate`) reads `packages/database/.env` or the shell environment, and Expo reads `apps/mobile/.env`.

```env
# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key   # auth guard + account deletion + backups

# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/personal_finances
DIRECT_URL=postgresql://user:pass@localhost:5432/personal_finances

# API (optional)
ANTHROPIC_API_KEY=            # AI features (chat, insights, import mapping, etc.) are disabled without it
AI_MODEL_FAST=                # Override default model IDs per role (also AI_MODEL_SMART, AI_MODEL_VISION)
SENTRY_DSN=                   # Error monitoring
FEEDBACK_WEBHOOK_URL=         # Where in-app feedback is delivered
BACKUP_ADMIN_USER_IDS=        # User UUIDs allowed to trigger POST /api/backup/run (unset = disabled)
BACKUP_ENCRYPTION_KEY=        # Optional: encrypt DB snapshots at rest (32-byte key, hex or base64)
GOOGLE_CLIENT_ID=             # Google Drive sync: all four must be set, or the feature is off
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:3000/settings/google-drive/callback
GOOGLE_TOKEN_ENCRYPTION_KEY=  # 32-byte key (hex or base64)
TRUST_PROXY_HOPS=0            # Reverse-proxy hops to trust for client IPs (0 = none locally; 1 on Railway, the default)
API_CORS_ORIGIN=http://localhost:3000   # Comma-separated allow-list
API_PORT=3001                 # PORT wins when set

# Frontend (public)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_SENTRY_DSN=       # Optional
NEXT_PUBLIC_POSTHOG_KEY=      # Optional; analytics is a no-op without it
NEXT_PUBLIC_POSTHOG_HOST=     # Optional PostHog host
NEXT_PUBLIC_SITE_URL=         # Optional canonical/OG/sitemap origin

# Mobile (apps/mobile)
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
EXPO_PUBLIC_API_URL=
```

### Local Development

```bash
# Install dependencies
pnpm install

# Generate Prisma client
pnpm db:generate

# Run database migrations
pnpm db:migrate

# Start web + api in development (web :3000, api :3001)
pnpm dev
```

### Mobile App

```bash
cd apps/mobile
pnpm start        # Expo dev server (or: pnpm ios / pnpm android / pnpm web)
```

### Docker

```bash
# Full stack: PostgreSQL + migrations + API + Web
docker compose up
```

Compose reads `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and the `NEXT_PUBLIC_*` values from a root `.env` (template: `.env.production.example`); the database runs locally, but auth still needs a Supabase project. All ports bind to `127.0.0.1` only.

### Other Commands

```bash
pnpm build          # Build all packages and apps
pnpm lint           # Type-check all packages (tsc --noEmit; there is no ESLint)
pnpm test           # Run all unit tests (Jest + Vitest)
pnpm db:studio      # Open Prisma Studio (database browser)

# Coverage (each enforces its workspace's thresholds)
cd apps/api && pnpm test:cov
cd apps/web && pnpm test:coverage   # also apps/mobile, packages/shared-utils, packages/shared-validators
```

## API

All endpoints are prefixed with `/api` and require authentication (Supabase Bearer token); only `/api/health` is public. The full endpoint table is in `CLAUDE.md`.

| Base path | Description |
|---|---|
| `/api/transactions` | CRUD, filters (`?month=YYYY-MM&type=&categoryId=&status=`), recurring-group delete |
| `/api/categories` | CRUD, filterable by type |
| `/api/budget-groups` | CRUD + assign categories/investments/funds to a group |
| `/api/budget-recommendations` | AI budget suggestions |
| `/api/credit-cards` | CRUD |
| `/api/installment-purchases` | CRUD (auto-generates child transactions) |
| `/api/investments` | CRUD + movements + contributions + `/summary` with CDI projections |
| `/api/funds` | CRUD + contributions + `/summary` |
| `/api/purchase-wishlist` | CRUD + `/reorder` |
| `/api/summary` | Monthly summary + `/trend` multi-month data |
| `/api/allowance` | Pay-yourself-first spending allowance for one month or a batch of months |
| `/api/commitments` | Share of upcoming income already committed to installments and recurring bills |
| `/api/review` | AI review of the last 6 months |
| `/api/cashflow-forecast` | Cash position projection with AI explanation |
| `/api/insights` | Spending insights |
| `/api/anomalies` | Spending anomaly detection |
| `/api/health-score` | 0–100 financial health score |
| `/api/chat` | AI assistant (tool-using chat over your data) + `/threads`, `/memories`, `/actions` (approve or reject proposed writes) |
| `/api/categorize` | AI category suggestion for a transaction |
| `/api/receipts/scan` | Receipt image → extracted transaction data |
| `/api/import` | CSV import: `/preview` + `/commit` |
| `/api/feedback` | Submit in-app feedback |
| `/api/profile` | Get/update profile, `/export` all data as JSON, delete account |
| `/api/google-drive` | Google Drive sync: status, `/auth-url`, `/connect`, settings, disconnect, `/sync` |
| `/api/backup/run` | On-demand DB snapshot (admin allow-list only) |
| `/api/health` | Health check (public) |

## Live CDI Rate

Investment yield projections use the real-time CDI rate fetched from the [Banco Central do Brasil open data API](https://dadosabertos.bcb.gov.br/) (series 4189). The rate is cached for 1 hour on the backend. If the BCB API is unreachable, a hardcoded fallback rate is used and the dashboard indicates the fallback to the user.

## Testing

| Suite | Framework | Location |
|---|---|---|
| API unit tests | Jest | `apps/api/src/**/*.spec.ts` |
| API integration tests | Jest + Postgres | `apps/api/test/integration/*.int-spec.ts` |
| Web unit tests | Vitest + Testing Library | `apps/web/src/**/*.test.{ts,tsx}` |
| Mobile unit tests | Vitest | `apps/mobile/src/**/*.test.{ts,tsx}` |
| Shared package tests | Vitest | `packages/*/src/**/*.test.ts` |
| E2E | Playwright | `apps/web/integration-tests/` |

Every workspace gates coverage at ≥75% on statements, branches, functions, and lines (web is gated higher), and CI runs every gate. CI also runs the API integration suite on a Postgres service, after it applies the migrations and checks them for drift against `schema.prisma`. E2E tests run locally against a mock Supabase server (`apps/web/integration-tests/mock-supabase-server.ts`) via `pnpm test:e2e` from `apps/web`; they are not part of CI. See `TESTING.md` for details.

## Deployment

Arcula runs on your own server with Docker Compose. The API container runs `prisma migrate deploy` on startup. CI runs tests, the integration suite, build and lint; it does not deploy.

## License

MIT. See `LICENSE`.
