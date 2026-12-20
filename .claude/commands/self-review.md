# Self-Review

Review your diff before you open a PR.

The conventions live in `CLAUDE.md` and the nearest `AGENTS.md`. This file does **not** repeat them. It is the review delta: what to hunt for beyond the convention list, and how high the bar is. When a rule here and `CLAUDE.md` disagree, `CLAUDE.md` wins; fix this file.

**How to run**

1. `git diff master...HEAD` (or the base branch) and `git status`.
2. Do the convention pass (section 0), then hunt with sections 1–13.
3. Run the commands in section 14.
4. Report only findings, most severe first, one per line: `path:line` — section — **blocking** or nit — what to change. Say "no findings" for a clean section only when asked.

---

## 0. Convention pass

Sweep every changed file against these `CLAUDE.md` sections by name. Do not skip one because the diff "looks small":

- Architecture Patterns: Backend, Auth, AI Provider, Frontend, Shared Packages
- File and component organization (incl. "Refactors change no behavior")
- Database Schema conventions (incl. the no-RLS rule: `userId` filters and a cross-user-access case for every id route)
- Shipping user-facing web changes (version bump, changelog, `nextVersion()`)
- Common Pitfalls (every bullet)
- Testing and Frontend Test Conventions

## 1. Unnecessary code (the most common finding)

- Unused props, exports, files, methods, i18n keys, CSS classes, dependencies. Ask "where is this used?"
- Redundant work: `x ?? undefined`, resets to the value a field already has, conditions that can never be true, a cast followed by a `??` guard, `.trim()` after a `\s+` replace.
- Speculative design: a prop or mode with one used value, a batch API for a single-item operation, a generic hook with one consumer, an opt-out boolean that invites prop drilling.
- A shared helper (`shared-utils`, `components/ui`, `src/lib`) with one consumer: move it next to that consumer. (A pure derivation in the feature's `lib/` with a test is still wanted, see `CLAUDE.md`.)
- Debug leftovers: `console.log`, commented-out code, `.only`, `.skip` with no reason, unused spies or mocks.
- A wrapper `div` whose classes could go on its only child.

## 2. Duplication and reuse

- Search before you accept new code: `packages/shared-utils`, `components/ui`, `src/lib`, the feature's `lib/`. Most "new" math and formatting exists already.
- Count repeats in the diff and say the number ("this block is repeated 4 times"). Three or more becomes a component, a helper or an array (`CLAUDE.md`).
- Near-identical siblings become one abstraction with the varying part passed in.
- Counter-rule: no shared abstraction for one consumer.

## 3. Types and nullability

- Challenge every `| null` and `?`. The type must match what the database and the domain guarantee. A transaction always has a category; a required field is not optional "to be safe".
- **Do not hide missing money.** A missing amount shown as `R$ 0,00` is a false statement in a finance app. Keep `null` and render `—`. Check each new `?? 0` and `?? ""` on a value that should exist.
- `||` against `??`: `0` is a valid amount, target and percent. `amount || fallback` replaces it. `!target` treats a target of 0 as "no target"; use `== null`.
- A nullable parent beats many nullable fields: `card: { ... } | null`, not every card field `| null`.
- Pick `null` or `undefined` for one concept, not both.
- A signature that lies: the type says `string`, but the body guards against a missing value. Fix the type or the caller.
- One type per payload shape: list rows and the detail view get separate types when they differ.
- Repeated inline object types (`{ value: string; label: string }` in several files) become one exported type.

## 4. Money and dates

- Every new money calculation rounds through `round2` (or the existing helper) at the same step as its siblings. Parts must add up to the total after rounding (installments, splits, allocations).
- A new aggregate that reads investments or funds directly must skip the linked transactions (`infrastructure/ledger/linked-rows.ts`), for both expense and income rows.
- Month bucketing and stepping of date-only values: only `toUtcMonth` / `addUtcMonths`. Hunt for `new Date(y, m + n, d)`, `toMonthString` on `@db.Date` values and local getters.
- Test the edges: the 29th–31st, December → January, a negative amount, a zero amount, a resgate larger than the position.
- Sign rules (APORTE/RESGATE, EXPENSE/RECEIVABLE) come from the existing helper, never a new inline `if`.

## 5. Backend and DDD

- **Invariants belong to the entity.** A new rule that guards an entity's state (for example "a parcela of a planned purchase is never PAID") goes in an entity method, so every use case gets it. Flag a new rule added only inside a use case. (Target state; see Phase 0 of `docs/SELF-HOSTING-ROADMAP.md`.)
- Fail loudly: throw on an impossible state. No `catch {}`, no `console.error` and continue, no `?.` that hides a bug.
- The right exception gives the right status: not found → `NotFoundException` (404), not a 500.
- Do not mutate function arguments or entities passed in.
- Query fan-out: sequential `await`s that are independent (use `Promise.all`), a repository call inside a loop, a list endpoint that loads relations the view never shows.
- Fix inconsistent data at the source, not with a normalization workaround in the web app.

## 6. Security

- User isolation in every query, including `updateMany`, `deleteMany`, counts and raw SQL. There is no RLS behind it: a missing `userId` filter leaks another household member's data. Every client-sent id of another row (category, card, fund, investment) goes through `OwnedRefsService` or a `userId`-scoped lookup.
- Each new endpoint that takes an id has a case in `apps/api/test/integration/cross-user-access.int-spec.ts` (expect 404, nothing changed).
- `@AdminOnly()` on every route that acts on other users or the install. A change to a user's role, disabled state or existence calls `activeUsers.forget(userId)`.
- Tokens: never in localStorage, a readable cookie, a log line or a URL other than the one-time invite/reset links; only hashes in the database. A new route that checks a secret gets the credential `@Throttle`.
- Nothing new leaves the server by default: an outside call (a new API, telemetry, a CDN font) is off until the admin configures it.
- No mass assignment: no spread of the request body into a Prisma `data`.
- Raw SQL only through `Prisma.sql` tagged templates.
- `@Public()` only where the endpoint must work without login. Say why in the PR.
- Model output never drives a write directly (propose-only, `CLAUDE.md`). Model output that is rendered goes through React escaping, never `dangerouslySetInnerHTML`.
- No secrets, tokens or personal data in code, logs, test fixtures or error messages.

## 7. Database and migrations

- A migration that drops or renames a column has a data step, or a reason in the PR.
- A new `NOT NULL` column has a default or a backfill.
- A new filter or sort on a large table has an index (`userId` first).
- Migration SQL matches `schema.prisma` (CI's drift check catches the rest).

## 8. Frontend and UX

- Icon-only buttons have an `aria-label` (i18n'd). Use semantic elements (`nav`, `ul`/`li`, `button`, not a clickable `div`).
- Money and number inputs accept a comma decimal (pt-BR) and reject `NaN`.
- Submit buttons show pending state and are disabled while the request runs (a double submit creates two transactions).
- Ask about real data size before you accept an unbounded list or a heavy chart: a user with 5 years of transactions, 50 investments.
- Search inputs are debounced.
- Every query key derived from the changed data is invalidated, including the AI cards.
- Colors: prefer semantic tokens over a raw color-scale pair (`text-green-600 dark:text-green-400`). Do not add new pairs once the tokens exist.
- Run the UI: mobile width, Tab/Shift+Tab, dark mode, both locales, a slow request.

## 9. Naming

- Names match what the code does: a `get*` that writes, a "pure-looking" helper that mutates, a file not named after its export.
- No abbreviations (`amt`, `pref`, `tx`), no single letters outside short lambdas, loop variables named for meaning.
- No `*Response` on domain or read-model types. The `I` prefix is for repository and DAO interfaces only.
- Code names stay code names (`Fund`, `RECEIVABLE`, `BudgetGroup`); do not rename them to match UI copy.

## 10. Comments

- A comment that narrates the code is a finding. Fix it structurally: rename, extract a named function, turn a data-shape comment into a type, a magic number into a named constant.
- Keep comments that explain *why*. When code moves, its *why* comment moves with it, word for word.
- A TODO needs a linked issue.

## 11. Unit tests (Jest, Vitest)

- Query by role, label or text (`getByRole`, `getByLabelText`). Flag new `querySelector`, class selectors and test ids where an accessible name exists.
- `getBy*` to assert presence, `queryBy*` to assert absence. Prefer `toBeVisible()`, `toBeDisabled()`, `toHaveTextContent()` over attribute checks and `toBeTruthy()`.
- Simulate real user actions: `@testing-library/user-event` once Phase 0 installs it; until then `fireEvent`, never a direct `.value =` assignment.
- Structure: nested `describe("when …")` with `beforeEach` at the right level, one behavior per `it`, a title that says the behavior ("shows the overdue badge when the due date has passed"), not "renders correctly".
- Expected values are hard-coded. Do not compute the expectation with the function under test.
- Assert every item of a list, not only the first.
- Test behavior, not internals: no spies on private methods, no asserts on internal state.
- New pure functions, entity methods and DAO queries have tests. Missing cases you know about get an `it.todo`.

## 12. Playwright (delta over `/playwright-patterns`)

- Assert what the user sees **and** the request body sent to the API.
- Exact counts and displayed values, not `toBeGreaterThan(0)` or element presence.
- Run a new flow with `--repeat-each 5` before merge.
- Prefer a Vitest test; Playwright is for user journeys.

## 13. Process

- Scope: a quick related fix is fine in the PR; a refactor goes in its own PR. Refactors change no behavior (`CLAUDE.md`).
- A PR over ~700 added lines (excluding tests, migrations and data files) is split, or the PR says why it can't be.
- Removed behavior has a replacement or a stated reason ("was this removed on purpose?").
- When the same finding shows up a second time, add the rule to `CLAUDE.md`, the nearest `AGENTS.md`, or this file.

## 14. Final commands

```bash
pnpm format                              # Prettier; CI fails on unformatted files
pnpm build && pnpm lint                  # lint depends on ^build
pnpm test
cd apps/api && pnpm test:cov             # coverage gates (plain pnpm test does not enforce them)
cd apps/web && pnpm test:coverage
pnpm check:size && pnpm check:layout && pnpm depcruise && pnpm knip
cd packages/shared-utils && pnpm test:mutation   # when the change touches the money math
cd apps/api && pnpm test:integration     # when the change touches routes, raw SQL or auth (needs INTEGRATION_DATABASE_URL)
git status                               # only files that belong to this change
```

When the change is user-facing, run the app and use the feature (`/run`).
