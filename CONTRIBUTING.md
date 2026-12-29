# Contributing

Thanks for helping. Arcula is small on purpose: one household, one server, no outside services
unless the admin turns them on. A change that keeps it that way is easy to merge.

## Before you start

- For anything bigger than a bug fix, open an issue first and describe the problem. It saves you
  work on something that would not be merged.
- Read `docs/ARCHITECTURE.md`. The rules there are checked by CI, not by reviewers.
- New here? Pick an issue labelled
  [`good first issue`](https://github.com/rrambul/arcula/issues?q=is%3Aopen+label%3A%22good+first+issue%22)
  or look at the [project board](https://github.com/users/rrambul/projects/2). Comment on the
  issue so nobody else takes it.

## Set up

Needs Node 22 or later (CI and the images use Node 24 LTS), pnpm 10 and Docker.

```bash
pnpm install
pnpm db:generate
docker run -d --name arcula-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=arcula -p 5432:5432 postgres:16-alpine
printf 'DATABASE_URL=postgresql://postgres:postgres@localhost:5432/arcula\nDIRECT_URL=postgresql://postgres:postgres@localhost:5432/arcula\nAUTH_SECRET=%s\n' "$(openssl rand -hex 32)" > apps/api/.env
cp apps/api/.env packages/database/.env
pnpm db:migrate
pnpm dev                        # web on :3000, API on :3001
```

Open http://localhost:3000: the first visit creates the admin account.

Build the shared packages before you run the web or API tests or `tsc` on their own. If you
don't, they fail with "cannot find module '@arcula/shared-types'":

```bash
pnpm --filter "./packages/*" build
```

## Checks

CI runs all of these and fails on any finding. Run them before you push:

```bash
pnpm format:check
pnpm build && pnpm lint      # type-check every workspace
pnpm eslint                  # strict type-checked rules
pnpm depcruise               # architecture rules
pnpm test                    # unit tests
cd apps/api && pnpm test:integration   # needs INTEGRATION_DATABASE_URL to a local *_test database
```

The coverage gates only go up. A new API route that takes an id needs a case in
`apps/api/test/integration/cross-user-access.int-spec.ts`.

## Pull requests

- One change per pull request, with a conventional commit title (`feat:`, `fix:`, `docs:` …).
- User-facing web changes bump `apps/web/package.json` and add a changelog entry in
  `apps/web/src/features/changelog/changelog-data.ts`, in English and Portuguese.
- Every string the user sees goes through next-intl, in both `messages/en.json` and
  `messages/pt-BR.json`.
- Say what you tested and how.
- **Version conflicts are normal.** Every user-facing PR edits the same version line and
  changelog, so a PR that merges before yours causes a conflict. You don't need to fix it: the
  maintainer rebases your branch and sets the version with `nextVersion()` at merge time. You
  stay the commit author.
- **Answer review comments on the same branch.** Push the fixes to it. Don't close the PR to
  open a new one: the review history is lost.

## UI rules reviewers check

- Keyboard focus: `focus-visible:outline-hidden` with the shared ring
  (`focus-visible:ring-2 focus-visible:ring-ring`). Not `outline-none`: it hides focus in
  Windows High Contrast.
- Tap targets: at least 24 × 24 px, and 44 × 44 px on touch screens (`pointer-coarse:size-11`).
  Make sure a parent with `overflow` doesn't cut off the focus ring.
- Colours: use the tokens (`bg-positive`, `text-negative`, `bg-warning`, `text-muted-foreground`
  …), never raw Tailwind colours such as `emerald-600`. Normal expenses use the text colour with
  a "−"; red is only for over budget, overdue and real losses. See `docs/BRAND.md`.
- Negative numbers use the typographic minus "−", not "-". Use `withMinusSign` from
  `@arcula/shared-utils`.

## Security issues

Not in a public issue: see `SECURITY.md`.
