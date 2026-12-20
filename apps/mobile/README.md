# Arcula — Mobile (Expo)

Native iOS / Android client for Arcula. It talks to the same NestJS API as the web
app and shares types and pure logic through the `@arcula/shared-types` and
`@arcula/shared-utils` workspace packages (not `shared-validators`).

Phase 5 (Mobile Apps) of [`NORTHSTAR.md`](../../NORTHSTAR.md): 5.2–5.4 are done,
5.5 (store builds and submission) is not started. Built on **Expo SDK 56** +
Expo Router (file-based routing), React Native 0.85, React 19.

> Expo moves fast — check the versioned docs at
> https://docs.expo.dev/versions/v56.0.0/ before changing native config.

Conventions and testing gotchas for agents: [`AGENTS.md`](./AGENTS.md).

## What's wired up

- **Auth** — Supabase email/password with sign-up, forgot/update/change password and
  password-reset deep links (`lib/auth.tsx`, `lib/supabase.ts`, PKCE). The session is
  kept in the device keychain via `expo-secure-store` (`lib/secure-session-storage.ts`).
  The tab group redirects to `/sign-in` without a session and to `/onboarding` until the
  profile is onboarded.
- **Data** — React Query hooks (`api/use-finances.ts`) over a thin REST client
  (`lib/api.ts`) that mirrors the web client and attaches the Supabase bearer token.
- **Screens** — a tab bar (**Dashboard**, **Transactions**, **Goals**, **Investments**,
  **More**) plus stack screens reached from **More**: **Categories**, **Credit cards**,
  **Installments** (with a detail screen: confirm a planned purchase, delete parcelas),
  **Budgets** (with category/investment/goal assignment), **Wishlist**, **AI insights**,
  **Assistant** (chat with saved history, memories and proposed actions to confirm),
  **Search**, **Notifications**, **Learn**, **What's new**, **Send feedback** and
  **Settings**. Transactions, categories, credit cards, budgets, wishlist, goals and
  investments have create/edit/delete; goals and investments also have contributions,
  movement ledgers and an edit-amounts mode.
- **Add/edit forms** — modal screens built on the shared `FormScreen` + `TextField` kit
  (`components/ui.tsx`); edit mode loads the record and adds a delete action. Reachable
  via the FAB or by tapping a list row. Dates are typed `YYYY-MM-DD` with a "Today"
  shortcut (`DateField`), not a native picker.
- **Receipt scanning** — camera or photo library (`expo-image-picker`) in the
  new-transaction form, sent to `POST /api/receipts/scan`.
- **AI** — `insights.tsx` is a generate-on-demand hub (spending insights, health score,
  anomalies, cashflow forecast, budget tips); `chat.tsx` is the finance assistant. AI text
  is requested in `pt-BR`; results are cached per session (no token spend on load).
- **Settings** — edit profile (name/currency), change password, export data (share
  sheet), delete account, appearance (system/light/dark), language (en/pt),
  notifications and biometric toggles.
- **Biometric unlock** (`lib/biometric.ts`, `components/biometric-gate.tsx`) — Face ID /
  fingerprint gate, opt-in from Settings, re-locks when the app backgrounds.
- **Local notifications** (`lib/notifications.ts`, `lib/reminders.ts`) — bill reminders
  (overdue/upcoming expenses) + over-budget alerts, opt-in from Settings.
- **Quick add** (`lib/quick-actions.ts`) — home-screen app-icon shortcut that
  deep-links into the new-transaction modal.
- **Shared month state** (`lib/month.tsx`) keeps the month in sync across screens.
- **Currency/locale** comes from the user's profile via `setCurrencyConfig`.

Web-only for now: CSV/statement import, Google Drive sync, the six-month review, the
savings projection, the allowance and income-commitment cards.

## Getting started

1. Install deps from the repo root (pnpm workspace) and build the two shared packages
   (Metro resolves them through their `dist/`; rebuild after changing them):

   ```bash
   pnpm install
   pnpm --filter @arcula/shared-types --filter @arcula/shared-utils build
   ```

2. Configure env:

   ```bash
   cp apps/mobile/.env.example apps/mobile/.env
   # fill in EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY / EXPO_PUBLIC_API_URL
   ```

   Make sure the API (`pnpm dev` at the root, port 3001) is reachable from your
   device/emulator — `.env.example` lists the host for the iOS simulator, the
   Android emulator (`10.0.2.2`) and a physical device.

3. Start the app:

   ```bash
   cd apps/mobile
   pnpm start          # then press i / a, or scan the QR code
   pnpm ios            # iOS simulator
   pnpm android        # Android emulator
   pnpm web            # react-native-web in the browser
   pnpm typecheck      # tsc --noEmit (not run in CI)
   pnpm test           # Vitest unit suite
   pnpm test:coverage  # + V8 coverage, 75% gates (what CI runs)
   ```

   Biometrics, notifications, quick actions, secure storage and the image picker are
   native modules: use a development build (`npx expo run:ios` / `run:android`), not
   only Expo Go, to try them.

## Testing

Tests use **Vitest + happy-dom + @testing-library/react**, matching the web app
and shared packages (`vi.mock`, factories/stubs in `src/test-utils`).

- **Logic, hooks & services** — colocated `*.test.ts(x)` under `lib/`, `components/`
  and `api/use-finances` (query keys + mutation invalidation).
- **Screens** — rendered through **react-native-web** (aliased in `vitest.config.ts`;
  native/Expo modules stubbed in `vitest.setup.ts`). Screen tests live in
  `src/screen-tests/` (kept out of `app/` so Expo Router doesn't treat them as routes).
  `renderWithProviders` wraps Query + I18n + Theme + Month providers; data hooks are
  mocked per test.

No simulator is needed. The `_layout` nav files and the `query`/`supabase` init are
left out of coverage by design (provider/route wiring). The `jest-expo` harness is
intentionally unused: on SDK 56 + Jest 30 + pnpm its "winter" runtime trips Jest's
module-scope guard, so we render via react-native-web instead.

## Structure

```
src/
├── app/                     # Expo Router routes
│   ├── _layout.tsx          # Providers (Query, I18n, Auth, Month, Theme) + root Stack + splash
│   ├── (app)/               # Authenticated tab group
│   │   ├── _layout.tsx      # Tabs + session/onboarding guard + biometric gate + quick actions
│   │   ├── index.tsx        # Dashboard
│   │   ├── transactions.tsx
│   │   ├── funds.tsx        # Goals
│   │   ├── investments.tsx
│   │   └── more.tsx         # Hub for every other screen
│   ├── sign-in.tsx, sign-up.tsx, forgot-password.tsx, update-password.tsx
│   ├── new-*.tsx            # Add/edit modals (transaction, category, credit card, budget, ...)
│   └── *.tsx                # Other stack screens (settings, chat, insights, wishlist, ...)
├── api/use-finances.ts      # Every React Query hook
├── components/              # ui.tsx kit, charts, forms, per-screen parts in <screen>/ folders
├── lib/                     # auth, supabase, api, i18n + messages, month, theme, biometric, ...
├── screen-tests/            # Screen tests (outside app/)
└── test-utils/              # factories, stubs, renderWithProviders, createQueryWrapper
```

## Next (NORTHSTAR 5.5)

EAS build config (there is no `eas.json` yet), app-store assets and screenshots, and
store submission. Deferred: remote push (needs a backend endpoint for Expo push tokens)
and a visual home-screen widget (needs a native extension target).
