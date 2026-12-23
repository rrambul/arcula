# Self-Hosting Roadmap

Purpose: fork Arcula into an open-source, private-first app that people run on their own server.
Written 2026-11-14. Arcula (the hosted app) stays as it is. Phase 0 happens in Arcula. All other phases happen in the fork.

## Status (2026-12-20)

| Phase | State | Notes |
|---|---|---|
| 1. Fork setup | Done | Fresh history from Fortuna `6a6033d7`, MIT, packages `@arcula/*`, gitleaks clean |
| 2. Remove hosted-only parts | Done | Mobile, PostHog, landing, legal, feedback form, Supabase folder gone; one baseline migration without RLS |
| 3. Built-in auth (API) | Done | Integration tests for setup race, rotation, reuse detection, throttling. An independent security review found 1 high (X-Forwarded-For let clients pick their rate-limit bucket), 3 medium (throttler before auth, first-visitor setup, login CSRF by form) and 6 low issues; all fixed except sign-up's "email exists" answer, kept on purpose. A human review is still worth doing before 1.0 |
| 4. Web auth | Done | One origin, in-memory access token, Web Locks single-flight refresh, cross-tab sign-out |
| 5. Users and admin | Done | Users page, invites, sign-up mode, admin reset links, `reset-password` CLI, SMTP optional, ADMIN role replaces `BACKUP_ADMIN_USER_IDS` |
| 6. Backups | Done | `BACKUP_DIR` + optional S3, retention, includes logins; `restore-backup` and `backup-now` CLIs; restore tested in CI |
| 7. Private-first AI | Done | AI off until `AI_PROVIDER`; OpenAI-compatible provider; vision-gated receipts; data notice. Field-tested 2026-12-21 with `qwen2.5:7b` on Ollama: every AI feature answered; a wrong-language category guess made the assistant report R$0, fixed in the query tool |
| 8. Packaging | Done | `compose.yml` (Caddy always in front, the only published service; ollama profile), GHCR release workflow (amd64 + arm64), migrations stop the API on failure; a `docker-smoke` CI job builds the images and boots the stack behind Caddy |
| 9. PWA | Done | Versioned service worker, offline read-only data, update prompt, iOS steps, shortcuts, safe areas; smoke set at 375 px in CI. Lighthouse replaced by manifest and service worker checks |
| 10. Docs and 1.0 | In progress | README, SELF-HOSTING, CONTRIBUTING, SECURITY, templates, ADRs done; repository still private, no `1.0.0` tag |

Phase 0 items done in the fork (2026-12-20 to 2026-12-21):
- A3 file-size ratchet (the OVERSIZE list is now empty), A4 module layout, A5 knip for unused
  files and dependencies (unused exports not checked yet), A7 commitlint.
- B1 `OwnedRefsService` on the unit of work. B2 the 10 oversize files split. B3 one default-values
  shape in the installment form. B4 fewer queries on the dashboard reads (`/summary` 12 to 7, a
  12-month allowance batch 52 to 8; pinned by `dashboard-reads.int-spec.ts`). B5 business rules
  in 9 entities, refused with `DomainRuleViolation` (400). B6 repository writes report a missing
  row, so a read-then-write race answers 404, not 500. B7 the `?? 0` audit (3 API and 2 web
  fallbacks fixed). B8 semantic color tokens, with an ESLint rule against raw light/dark pairs.
- C1 + C2 Playwright smoke with axe in CI. C3 coverage gates at 85 for the API and shared-utils.
  C4 Stryker on the money math, score 93, in CI (it found that XIRR returned 4950% when every
  cash flow fell on one day). C5 web tests on `user-event` (994 `fireEvent` calls to 6, each with
  a reason; an ESLint rule bans new ones).
- D2 Dependabot (Node majors moved by hand, LTS to LTS). D3 pnpm catalog. E1 ADRs in `docs/adr`.

Still open: knip for unused exports.

## Decisions

| Topic | Decision | Reason |
|---|---|---|
| Repo | Fork, with a fresh git history | The fork drops Supabase outright, so it needs no adapter layer. A fresh history also removes old secrets, Railway ids and personal emails. |
| License | MIT | Arcula has no users to protect. MIT is the simplest license for contributors. |
| Users | More than one user per install | A household shares one server. Each user owns their own data. |
| Auth | Built into the API (email + password) | No third-party service. One less container. |
| Database | Plain Postgres 16, no RLS | Without Supabase there is no PostgREST. The API is the only database client, so RLS protects nothing. |
| Outside services | Off by default | No user data leaves the server until the admin turns a service on. The one request on by default fetches the public CDI and IPCA rates (no user data); `MARKET_RATES=off` stops it, and the images keep the Prisma and Next.js telemetry off. |
| Phones | PWA only. The fork deletes `apps/mobile` (decided 2026-11-23) | The server serves the app, so a phone needs no build, no store and no "server URL" field. One codebase to keep secure instead of two. |
| Quality bar | Gold standard, checked by CI, done before the fork | Contributors copy the code they see. A rule that lives only in `CLAUDE.md` does not reach them; a CI check does. |

Name: **Arcula** (decided 2026-11-24), Latin for "little chest", the household's money box. Checked 2026-11-24:
- No app, product or exact trademark called Arcula.
- npm `arcula` is free. arcula.org and arcula.money had no DNS records.
- The GitHub org `arcula` is taken (empty), so the repo lives under the owner's account.
- Nearest names: the 2019 research project "Arcula" (a crypto HD wallet, GitHub) and the registered US mark ARCULUS (Arculus Holdings: a crypto cold-storage wallet, financial and computer classes). Different spelling and product. A lawyer's check is worth it before any commercial use.

## Size key

S = 1 to 2 evenings. M = 1 week of evenings. L = 2 or more weeks of evenings.

---

## Phase 0: gold-standard quality gate, in Arcula, before the fork (L)

**Split (decided 2026-11-23).** Only the four items marked "before the fork" block Phase 1: A1 ESLint, A2 dependency-cruiser, C6 cross-user 404 tests, D1 security checks. The rest of Phase 0 moves into the fork after Phase 1, where contributors see it happen.

The code becomes public, and every contributor copies the patterns they see. Do this work in Arcula: the hosted app gains it too, and the fork inherits it on day one.
Skip code that the fork deletes: Supabase auth, PostHog, the marketing landing, the Railway deploy docs, and the Expo app (`apps/mobile`).

Start point (measured 2026-11-14):

- Good: 0 `as any` outside tests, 1 TODO, no `@ts-ignore`, coverage gates in CI, i18n key parity, the 2026-11 refactor backlog done.
- Gaps: no ESLint or formatter; the architecture rules live only in `CLAUDE.md`; E2E and the mobile typecheck are not in CI; mobile has 2 type errors; `OwnedRefsService` reads `PrismaService` directly; 8 non-data files are over 300 lines.

### A. Turn the rules into CI checks

1. **Before the fork. Done 2026-11-23** (`pnpm eslint`, in CI; 6,448 findings at the start, 0 now; every disable carries its reason). ESLint (flat config): `typescript-eslint` `strict-type-checked`, `react-hooks`, `jsx-a11y`. ~~Prettier for format, in one commit listed in `.git-blame-ignore-revs`.~~ Prettier done 2026-11-14 (width 100, Markdown ignored, checked first in CI).
2. **Before the fork. Done 2026-11-23** (`pnpm depcruise`, in CI; also a shared-kernel rule for `apps/api/src/shared/domain/`). dependency-cruiser with these rules:
   - `domain/` imports nothing from `application/`, `infrastructure/` or `presentation/`.
   - Use cases never import `PrismaService`. Only the backup snapshot, the profile export and `infrastructure/` may.
   - No vendor AI SDK import outside `infrastructure/ai/`.
   - A web feature imports another feature only through its `index.ts`.
   - No cross-package relative imports.
   - No circular imports.
3. A file-size check: CI fails on a non-data source file over 300 lines. The exempt list is in the script, with a reason for each entry (chat action registry, changelog data, guide content, test factories).
4. A module-layout check: each full-DDD module has the same four folders, and each read-only module has no `domain/`.
5. knip: no unused files, exports or dependencies.
6. ~~Run the mobile `typecheck` in CI. Fix the 2 existing errors first.~~ Done 2026-11-14: mobile has a `lint` script, so `pnpm lint` checks it.
7. commitlint for conventional commits (the history already follows them).

### B. Close the known gaps

1. Move `OwnedRefsService` onto `PrismaUnitOfWork`. Remove the item from Known Technical Debt.
2. Split the files over 300 lines, using the container-and-parts rule:
   - API `get-monthly-allowance.use-case.ts` (392): move the math into a pure `allowance-calculation.ts`
   - web `installment-form-dialog.tsx` (390 on 2026-11-23), `tour-overlay.tsx` (329)
   - Mobile files are out of scope: the fork deletes the app.
3. Fix the remaining nit from the refactor backlog: the two default-value shapes in `installment-form-dialog`.
4. Review query fan-out on the dashboard and summary endpoints (see the prod latency notes). A self-hosted Raspberry Pi has less headroom than Railway.
5. Entities own their invariants. Today the entities hold data and `toPlain()`, and only 2 have an `update` method; the rules live in use cases. Write the ADR, then move each rule into an entity method, one module per PR. Start with installments ("a parcela of a planned purchase is never PAID", "a purchase with paid parcelas can't go back to planned").
6. Repository not-found contract. 16 repository methods return `| null`. Decide in an ADR: return `null` and let the use case throw, or throw in the repository. Apply the choice everywhere.
7. Audit the 100 `?? 0`, 96 `?? ""` and 8 `|| 0` outside tests. Fix each one that hides missing data or replaces a valid 0.
8. Semantic color tokens (`positive`, `negative`, `warning`, `info`) in `globals.css` for light and dark. Replace the 152 `dark:text-*-400` pairs.

### C. Tests

1. Run a Playwright smoke set in CI: login, add a transaction, dashboard, one AI card with AI off.
2. Add axe accessibility checks to the smoke set.
3. Raise the coverage gates to 85 for the API `application/` layers and shared-utils. Keep the ratchet rule (raise, never lower).
4. Mutation testing (Stryker) on the money math in shared-utils: installment distribution, XIRR, CDI, rounding. Target a score of 80. A wrong number in a finance app is the worst kind of bug.
5. Install `@testing-library/user-event` in web. Move tests off `fireEvent` (64 web files) and `querySelector` (93 calls in web tests) one feature at a time.
6. **Before the fork. Done 2026-11-23** (`test/integration/cross-user-access.int-spec.ts`: 41 path and 15 body cases; it found 3 routes that answered 200 or 500, now 404). An "another user's id gives 404" test for every endpoint that takes an id. The multi-user fork depends on it.

### D. Security and dependencies

1. **Before the fork. Done 2026-11-23** (`.github/workflows/security.yml`; CodeQL runs only once the repository is public; audit exceptions in `docs/SECURITY-CHECKS.md`). CodeQL, gitleaks and `pnpm audit --audit-level high` in CI.
2. Renovate (or Dependabot) with grouped weekly PRs.
3. A pnpm `catalog:` in `pnpm-workspace.yaml` for the dependencies that web, mobile and the API share (zod, typescript, testing libraries), so they stay on one version. Arcula still has mobile; the fork shares only web and the API.

### E. Architecture docs

1. Architecture Decision Records in `docs/adr/`, one short record (context, decision, consequences) for each:
   - 4-layer DDD modules, and read-only modules without a domain
   - the DAO read side
   - the unit of work
   - propose-only agent writes
   - linked ledger transactions for investments and goal deposits
   - planned purchases count in every aggregate
   - entities own their invariants (B5)
   - the repository not-found contract (B6)
2. `/self-review` is a review delta over `CLAUDE.md`, not a copy of it (done 2026-11-14). Keep it that way when `CLAUDE.md` changes.
3. Move the human-facing parts of `CLAUDE.md` into `docs/ARCHITECTURE.md` and a first `CONTRIBUTING.md`. `CLAUDE.md` links to them and keeps only agent-specific notes.

Done when: every check above runs in CI and is green on master: lint, format, dependency-cruiser, file size, module layout, knip, typecheck in all workspaces, unit tests with coverage, mutation score, integration, E2E smoke with axe, CodeQL, gitleaks, audit. No exemption lacks a written reason.

---

## Phase 1: fork setup (S)

1. Create the new GitHub repo as private. It stays private until Phase 10.
2. Copy the working tree, not the history: `git archive master | tar -x -C ../arcula`. Make one initial commit.
3. Add `LICENSE` (MIT) with your name and the year.
4. Run gitleaks on the new tree. Remove anything it finds.
5. Delete hosted-only docs: `RAILWAY_AUTO_DEPLOY.md`, `NORTHSTAR.md`, `docs/BRAZIL-MARKET-ANALYSIS.md`, `docs/AWS-LEARNING-PLAN.md`, the northstar docs.
6. Add `UPSTREAM.md`. It records the last Arcula commit you copied features from. The histories do not share a commit, so move features with `git format-patch` + `git apply`.
7. Restart versions: web `0.1.0`, empty changelog. Decide if `-beta` stays (it drives the Beta badge through `IS_BETA`).
8. Make CI green on the fork before you change anything else.

Done when: the fork builds, CI passes, and gitleaks finds nothing.

## Phase 2: remove hosted-only parts and squash the migrations (M)

1. Remove PostHog: `analytics-provider.tsx`, `lib/analytics`, the cookie consent banner, the `NEXT_PUBLIC_POSTHOG_*` vars.
2. Keep Sentry, but off by default. It works with a self-hosted GlitchTip DSN.
3. Remove the marketing landing (`app/welcome`, `features/marketing`), `terms`, `privacy` and their E2E specs. The root URL goes to login or the dashboard.
4. Feedback: replace the webhook form with a link to GitHub issues, or remove the module.
5. Delete `apps/mobile`: the workspace entry, its CI test and lint steps, its `AGENTS.md`, and the mobile sections of `CLAUDE.md`. `shared-utils` and `shared-types` stay (web and the API use them).
6. Squash the 47 migrations into one baseline migration:
   - Generate it from `schema.prisma` with `prisma migrate diff --from-empty`.
   - Leave out every RLS policy, `auth.uid()` call, Supabase role and grant.
   - Delete `supabase-auth-stub.sql` from CI. Keep the drift check.
7. Delete the `supabase/` folder.

Done when: `docker compose up` starts the app without Supabase vars (login is still broken until Phase 3), and CI passes.

## Phase 3: built-in auth in the API (L)

This is the security-critical phase. Run `/security-review` on it before you merge.

Schema (new migration):

- `User`: id (UUID, also the `Profile` id), email (unique, lowercase), `passwordHash`, `role` ADMIN/MEMBER, `disabledAt`, timestamps.
- `RefreshToken`: id, userId, `tokenHash`, `familyId`, `expiresAt`, `revokedAt`, user agent, timestamps.
- `PasswordResetToken`: id, userId, `tokenHash`, `expiresAt`, `usedAt`.
- `Invite`: id, email (optional), `tokenHash`, role, `expiresAt`, `usedAt`, `createdById`.
- `Profile` gets an FK to `User` with Cascade.

Rules:

- Hash passwords with argon2id.
- Access token: JWT, HS256, signed with `AUTH_SECRET`, 15 minutes.
- Refresh token: random 32 bytes. Store only its SHA-256 hash. Rotate it on each use. If someone uses an old token again, revoke the whole family (theft detection).
- Throttle login, signup and reset to 5 per minute per IP.
- Login gives the same error for an unknown email and a wrong password.

Endpoints (`@Public()` except where noted):

| Method | Path | Note |
|---|---|---|
| GET | `/api/auth/setup` | `{ needsSetup }`: true while the users table is empty |
| POST | `/api/auth/setup` | Creates the first user as ADMIN. Refused when any user exists |
| POST | `/api/auth/signup` | Needs a valid invite token, or open sign-up turned on |
| POST | `/api/auth/login` | Returns the access token and sets the refresh cookie |
| POST | `/api/auth/refresh` | Rotates the refresh token |
| POST | `/api/auth/logout` | Revokes the current refresh token |
| POST | `/api/auth/password` | Auth. Change password; revokes the other sessions |
| POST | `/api/auth/reset/request` + `/reset/confirm` | Sends an email only when SMTP is set |
| GET/DELETE | `/api/auth/sessions[/:id]` | Auth. List and revoke your sessions |

Code changes:

1. Replace `SupabaseAuthGuard` with `JwtAuthGuard`. Keep `@Public()` and `@CurrentUserId()` the same, so no controller changes.
2. Signup creates the `Profile`, so the guard no longer auto-provisions one.
3. Replace `supabase-auth-users.ts` (profile module): account deletion deletes the `User` row and the cascade removes everything else. The pending-deletion sweep becomes simpler or goes away.
4. Remove `@supabase/supabase-js` from the API.
5. Write integration tests for refresh rotation, reuse detection and the setup race (two setup requests at the same time give exactly one admin).

Done when: curl can run setup, login, refresh and logout, the API tests pass, and the security review finds nothing open.

## Phase 4: web auth (M)

1. Use one origin: Next.js rewrites `/api/*` to the API's internal URL. Then the refresh token is an `httpOnly`, `Secure`, `SameSite=Strict` cookie, and CORS goes away.
2. Replace `lib/supabase/*` with `lib/auth/*`: the access token lives in memory, and a refresh call runs on load and before the token expires.
3. `middleware.ts` checks for the refresh cookie and sends you to `/login` (or `/setup`) when it is missing.
4. Rewrite the login, signup, forgot-password and update-password pages. Add `/setup` (first run) and `/invite/[token]`. Delete `auth/callback`.
5. Update `api-client.ts`, `use-current-user-id.ts`, `session-cleanup-provider.tsx`, the password section and the delete-account dialog.
6. Tests: replace the Supabase client mock in `vitest.setup.ts`. Replace `mock-supabase-server.ts` in Playwright with a mock of `/api/auth/*`.
7. Add i18n keys to both catalogs.

Done when: a new install opens `/setup`, the admin logs in, the session lasts past 15 minutes, logout works, and the Vitest and Playwright suites pass.

## Phase 5: users and admin (M)

1. Settings > Users page (ADMIN only): list users, invite, change role, disable, delete.
2. Invite links: single use, 7-day expiry, optional email lock. The admin copies the link, so SMTP is not needed.
3. Sign-up mode setting: invite-only (default) or open.
4. Admin password reset makes a one-time reset link for the admin to send. It works without SMTP.
5. CLI last resort: `pnpm admin:reset-password <email>` inside the API container.
6. Optional SMTP (`SMTP_URL`, `MAIL_FROM`): reset emails and invite emails.
7. Replace `BACKUP_ADMIN_USER_IDS` with the ADMIN role.

Out of scope: shared data between users (a joint household budget). Each user sees only their own data. See "Later".

Done when: the admin invites a second user, that user signs up and sees an empty account, and neither user can read the other's data (add an E2E test for this).

## Phase 6: backups (S)

1. Replace the Supabase Storage target with a local folder (`BACKUP_DIR`, a Docker volume).
2. Add an optional S3-compatible target (`BACKUP_S3_ENDPOINT`, bucket, keys) for MinIO, Backblaze B2, Cloudflare R2 or AWS S3.
3. Keep the AES-256-GCM encryption with `BACKUP_ENCRYPTION_KEY`. Keep the daily cron. Add a retention setting (default 30).
4. Add a restore command and test it in CI on a throwaway database.

Done when: a backup made on one install restores on a new install.

## Phase 7: private-first AI (M)

1. AI stays off until the admin sets a provider. Settings shows "AI off" or the provider and models.
2. Add an OpenAI-compatible provider beside `AnthropicAiProvider`, selected with `AI_PROVIDER=anthropic|openai-compatible` and `AI_BASE_URL`. This covers Ollama, LM Studio, vLLM and OpenRouter, so AI can run with no data leaving the server.
3. Hide receipt scanning when the configured model has no vision.
4. Before a user's first AI use, show what data goes to the provider and where the provider runs (local or remote).
5. Chat tool use needs a model with tool calls. Document which local models work.

Done when: the chat, insights and categorize features work against a local Ollama model.

## Phase 8: packaging (M)

1. One `compose.yml` for users: `postgres`, `api`, `web`, and an optional `caddy` profile for automatic HTTPS.
2. Publish images to GHCR for amd64 and arm64 (Raspberry Pi, Synology), tagged with the version and `latest`, from a GitHub Actions release job.
3. Required env: `APP_URL`, `AUTH_SECRET`, `POSTGRES_PASSWORD`. Everything else is optional. Ship a commented `.env.example`.
4. The API runs `prisma migrate deploy` on start (it does today). Upgrade is `docker compose pull && docker compose up -d`.
5. Refuse to start when `AUTH_SECRET` is missing or shorter than 32 bytes.
6. Postgres is not exposed outside the Docker network.

Done when: on a clean machine, copying `compose.yml` + `.env` and running one command gives a working app over HTTPS.

## Phase 9: PWA for phones (M)

The web app is already a PWA: a manifest, a service worker with an offline page, and an install banner. This phase makes it good enough to replace the Expo app on a phone.

1. HTTPS. A service worker and the install prompt need a secure origin; `http://192.168.x.x` does not install. `docs/SELF-HOSTING.md` covers three ways: the Caddy profile (Phase 8) with a public domain, Tailscale (`*.ts.net` certificates), or a local CA.
2. Manifest from the install: app name from the fork, `start_url`/`scope` from `APP_URL`. Add manifest `shortcuts`: "Add transaction" (replaces the Expo quick action) and "Transactions".
3. Updates: the service worker cache name carries the app version. When a new version is waiting, show "New version: reload" instead of serving the old shell. Self-hosters upgrade with `docker compose pull`, so this happens often.
4. Offline: keep the offline page. Cache the app shell (JS, CSS, fonts, icons) and show the last loaded data read-only (React Query persisted to IndexedDB). Never queue writes offline in 1.0.
5. iOS: Safari has no `beforeinstallprompt`. Show "Share > Add to Home Screen" steps on iOS Safari. Use `env(safe-area-inset-*)` for the bottom nav and dialogs, and the `apple-touch-icon` and status-bar meta tags.
6. Phone features from the Expo app:
   - Receipt scan: the camera through `<input type="file" accept="image/*" capture="environment">` (web already has receipt scan; check it opens the camera on Android and iOS).
   - Bill and budget reminders: in-app list on the dashboard in 1.0. Web Push goes to "Later" (see below).
   - Biometric lock: goes to "Later" (passkeys/WebAuthn).
7. Layout check: every page at 375 px wide with no horizontal scroll, touch targets of 44 px or more, the bottom nav on every main page.
8. CI: run the Playwright smoke set (Phase 0 C1) also at a phone viewport. Add a Lighthouse installability check.

Done when: on Android Chrome and iOS Safari, a user installs the app from a self-hosted HTTPS server, opens "Add transaction" from the home-screen icon, sees the last data with no network, and gets the reload prompt after an upgrade.

## Phase 10: docs and 1.0 release (M)

1. `README.md`: what the app does, screenshots, quick start, and how to install it on a phone.
2. `docs/SELF-HOSTING.md`: install, reverse proxy, HTTPS, backup and restore, upgrade, SMTP, AI providers, Google Drive sync with your own Google OAuth client.
3. `CONTRIBUTING.md`, `SECURITY.md` (how to report a vulnerability), issue and PR templates.
4. Rewrite `CLAUDE.md` and the `AGENTS.md` files for the fork: no Supabase, no Railway, the new auth module.
5. Run the Phase 0 gate again on the fork, including the new auth code. CI must be green with no new exemptions.
6. Make the repo public. Tag `1.0.0` and publish the release notes.

Done when: a person who never saw the code installs it from the README alone.

---

## Later (not in 1.0)

- Shared households: shared accounts or budgets between users.
- OIDC login (Authelia, Authentik, Keycloak) for people who already run an identity provider.
- TOTP two-factor login.
- Encrypted fields at rest.
- Bank import from Open Finance / OFX feeds.
- Per-user AI keys.
- Web Push reminders for bills and budgets. Off by default: it needs VAPID keys, and each message passes through the browser vendor's push service (Google, Apple, Mozilla). Keep the payload generic ("2 bills due this week").
- App lock with passkeys (WebAuthn), to replace the Expo biometric lock.
- A native app, only if the PWA proves too limited.

## Risks

| Risk | What to do |
|---|---|
| Home-made auth has a security hole | Follow the Phase 3 rules, write integration tests, run `/security-review`, and publish `SECURITY.md` |
| The fork drifts from Arcula | Record syncs in `UPSTREAM.md`. Accept that some features will not cross over |
| Support work grows | Use GitHub issue templates. Answer only issues that follow the template |
| Local AI models fail on tool calls | Document tested models. Keep the rule-based fallbacks |
| iOS limits PWAs (storage can be cleared after weeks unused, push only for installed apps on iOS 16.4+) | The server holds all data, so a cleared cache loses nothing. Document the limits in `SELF-HOSTING.md` |
| Self-hosters run plain HTTP on the LAN, so the PWA does not install | Phase 9 item 1: document Caddy, Tailscale and a local CA. Show a hint on HTTP origins |
