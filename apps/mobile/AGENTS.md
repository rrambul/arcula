# apps/mobile — Expo (React Native)

## Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v56.0.0/ before writing any code.

## OVERVIEW

Arcula's native companion app: Expo SDK 56 + expo-router (file-based routing, `typedRoutes: true`), React Native 0.85, React 19, React Query v5. Talks to the same NestJS API as the web app. app.json enables `typedRoutes` and `reactCompiler`. `pnpm start` / `pnpm ios` / `pnpm android` / `pnpm web`; typecheck with `pnpm typecheck` (tsc --noEmit). Setup and env: `README.md`.

## STRUCTURE

```
src/
├── api/use-finances.ts    # ALL data hooks in one file — screen tests mock this single path
├── app/                   # expo-router routes
│   ├── _layout.tsx        # Providers: GestureHandlerRoot > SafeArea > Query > I18n > Auth > Month > Theme; root Stack
│   ├── (app)/_layout.tsx  # Tab bar: Dashboard (index), Transactions, Goals (funds), Investments, More
│   └── *.tsx              # 35 stack screens: auth (sign-in, sign-up, forgot/update/change-password), onboarding,
│                          # new-* forms, contribution/movement screens, chat, chat-history, assistant-memory,
│                          # insights, learn, search, notifications, changelog, settings, ...
├── components/            # Shared kit: ui.tsx (FormScreen, TextField, StatTile, ColorPicker, Segmented, Button…),
│                          # charts.tsx (SVG Donut/HBar/TrendBars), forms.tsx (DateField/ChipSelect/EmojiField),
│                          # field-styles.ts, delete-row-button, edit-load-state, action-confirm-card (chat proposals),
│                          # markdown.tsx, arcula.tsx (mascot), biometric-gate, month-switcher, screen-header, fab,
│                          # help-button; one folder per screen for its parts and form logic
│                          # (new-*/<thing>-form.ts, investments/, transactions/, investment-movements/, fund-contributions/, …)
├── lib/                   # supabase.ts, secure-session-storage.ts, api.ts, auth.tsx, auth-redirect.ts, query.tsx,
│                          # i18n.tsx + messages/{en,pt}.ts, month.tsx, theme*, prefs.tsx, guides.ts, biometric.ts,
│                          # notifications.ts, reminders.ts, quick-actions.ts, receipt.ts, budget.ts, fund.ts, investment.ts,
│                          # confirm-delete.ts, mutation-error.ts, date-input.ts, decimal-input.ts, edit-load-status.ts,
│                          # amount-edits.ts, use-amount-edits.ts, transaction-filters.ts, password-form.ts,
│                          # use-form-fields.ts, changelog-data.ts (copied from web)
├── screen-tests/          # Screen tests — kept out of app/ so expo-router ignores them
└── test-utils/            # factories, query/mutation stubs, renderWithProviders, createQueryWrapper
```

## AUTH & API

- **Supabase**: `@supabase/supabase-js` client in `src/lib/supabase.ts`, PKCE flow, session persisted in the device keychain via `src/lib/secure-session-storage.ts` (expo-secure-store, chunked under its 2048-byte limit; migrates the old AsyncStorage copy on first read). Env: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` (in `apps/mobile/.env`).
- **AuthProvider** (`src/lib/auth.tsx`): exposes `session`, `loading`, `recovering`, `recoveryError`, `signIn`, `signUp`, `resetPassword`, `updatePassword`, `signOut`. It also consumes incoming deep links (`expo-linking` `useLinkingURL`): a `?code=` from the password-reset email is exchanged with `exchangeCodeForSession` and routed to `/update-password`; `error`/`error_description` links land there too with the message (`src/lib/auth-redirect.ts` is the pure parser).
- **Gating** (`src/app/(app)/_layout.tsx`): no session → `<Redirect href="/sign-in" />`; profile without `onboardedAt` → `/onboarding`; then everything is wrapped in `BiometricGate` (expo-local-authentication). Home-screen quick actions are registered/routed here too.
- **apiClient** (`src/lib/api.ts`): thin fetch wrapper mirroring the web app — injects the Supabase Bearer token and prepends `/api`. Base URL from `EXPO_PUBLIC_API_URL` (default `http://localhost:3001`).

## CONVENTIONS & GOTCHAS

- **NO `shared-validators` dependency** — package.json only pulls `@arcula/shared-types` + `shared-utils`. Do not import `CreateXInput` validator types; define local payload interfaces in `src/api/use-finances.ts`.
- **All data hooks live in `src/api/use-finances.ts`** so screen tests can `vi.mock("@/api/use-finances")` from one path.
- **Permissive `Href`**: `typedRoutes: true` is set in app.json, but `.expo/types` is not generated during plain `tsc --noEmit`, so route strings typecheck even before the route file exists.
- **i18n**: `src/lib/i18n.tsx` — a local dictionary (`"en" | "pt"`, default `"en"`, AsyncStorage-persisted), NOT next-intl. The catalog is `src/lib/messages/en.ts` (its keys are the `MessageKey` type) and `pt.ts` (`Record<MessageKey, string>`): add every key to both or `tsc` fails. `useTranslations()` returns a `t(key: MessageKey, vars?)` bound to the active locale. Older screens still use English literals and migrate one at a time (new-transaction is done: `transactionForm.*`); new screens use `t()`.
- **Screen components**: expo-router treats every file under `src/app/` as a route, so a screen's sub-components and form logic go in `src/components/<screen>/` (see `components/new-transaction/`). Keep a screen file to state, data and layout; a form's fields live in one object via `useFormFields`, with initial values, `canSave` and payload builders as pure functions in `<thing>-form.ts` (pattern in root CLAUDE.md "Mobile"). Edit screens load their record with `use<X>ForEdit` and show loading/error/not-found through `lib/edit-load-status.ts` + `components/edit-load-state.tsx`. Typed amounts go through `lib/decimal-input.ts` (accepts pt-BR `1.234,56`, plain `1234.56` and en `1,234.56`). Delete confirms go through `lib/confirm-delete.ts` + `components/delete-row-button.tsx`; field styles come from `components/field-styles.ts`; fire mutations with `mutate(..., { onError: alertError })` (`useMutationErrorAlert()` from `lib/mutation-error.ts`) or `await mutateAsync` in try/catch with the error shown inline. There is no global mutation error handler, so a bare `mutate(...)` fails silently and a bare `void x.mutateAsync(...)` rejects unhandled.
- **AI hooks are generate-on-demand, pt-BR**: `useInsights`, `useHealthScore`, `useAnomalies`, `useCashflowForecast`, `useBudgetRecommendations` share `useAiQuery` (`enabled: false` + `staleTime: Infinity`) — the screen calls `refetch()`, results are session-cached only (no localStorage persistence like web). `useSendChat` is a mutation (the API stores the exchange; it invalidates `chat-threads` and `assistant-memories`); threads, memories and proposed actions (`usePendingActions`, `useConfirmProposedAction`, `useRejectProposedAction`) have their own hooks. Locale is hardcoded `AI_LOCALE = "pt-BR"`.
- **Contributions/movements are child rows**: edit/delete a fund contribution via `useUpdateFund`/`useDeleteFund` with the *contribution's* `id` (not the parent fund's); investment movements via `useUpdateMovement`/`useDeleteMovement` with `{ investmentId, movementId }`. The edit-amounts mode batches through `useBatchUpdateFundContributions` / `useBatchUpdateMovements` (one PATCH per row, one invalidation).
- **Native deps need a rebuild**: `react-native-svg`, `expo-image-picker`, `expo-local-authentication`, `expo-notifications`, `expo-quick-actions`, `expo-secure-store` etc. require a dev build / `expo prebuild` — adding to package.json isn't enough. Face ID and image-picker permission strings live in app.json plugins. There is no `eas.json` yet (store builds are NORTHSTAR 5.5).
- **UI naming**: UI says Goals/Budgets; code says Fund/BudgetGroup (matches web).
- **Changelog**: `src/lib/changelog-data.ts` mirrors the web changelog (web version numbers, en + pt entries) for the `/changelog` screen — keep it in sync when copying entries over; there is no version-match test here (unlike web). The app's own version (`app.json` / package.json, `1.1.0`) is separate from the web version.

## TESTING (Vitest + react-native-web)

- `pnpm test` = `vitest run` in happy-dom; `react-native` is aliased to `react-native-web` in `vitest.config.ts`. CI runs `pnpm test:coverage`, which enforces 75% on statements/branches/functions/lines. The `jest-expo` harness is intentionally unused: on SDK 56 + Jest 30 + pnpm its "winter" runtime trips Jest's module-scope guard.
- **No jest-dom**: assert with `.toBeTruthy()` / `.toBeNull()`, never `toBeInTheDocument()`.
- **`vitest.setup.ts` stubs native/Expo modules**: AsyncStorage, safe-area-context, `@expo/vector-icons`, expo-constants, expo-linking, expo-secure-store (also aliased to `src/test-utils/expo-secure-store.stub.ts` in `vitest.config.ts` so Vite can resolve it), expo-image-picker, react-native-svg (passthroughs so charts mount), expo-router (router/Stack/Tabs/Link), and `@/lib/auth` (defaults to an authenticated session — sign-in/sign-out tests override per file).
- **Screen tests** (`src/screen-tests/*.test.tsx`): render via `renderWithProviders` (Query + I18n + Theme + Month), mock `@/api/use-finances` per file with factories (`makeTransaction`, `makeFund`, `makeBudgetGroup`, `makeHealthScore`, …) and stubs (`useQueryStub`, `useMutationStub`, …) from `@/test-utils`. Tests of `settings.tsx` must also mock `@/lib/biometric` + `@/lib/notifications` (their mount effects hit native modules).
- **Coverage excludes** (`vitest.config.ts`): `screen-tests/`, `test-utils/`, `_layout.tsx` shells, `lib/supabase.ts`, `lib/query.tsx`.
- Vitest transpiles with esbuild (no type-check) — always run `pnpm typecheck` as well. CI type-checks mobile through its `lint` script (`pnpm lint`), and it has no type errors: keep it at zero.
