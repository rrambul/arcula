# Contributing

Thanks for helping. Arcula is small on purpose: one household, one server, no outside services
unless the admin turns them on. A change that keeps it that way is easy to merge.

## Before you start

- For anything bigger than a bug fix, open an issue first and describe the problem. It saves you
  work on something that would not be merged.
- Read `docs/ARCHITECTURE.md`. The rules there are checked by CI, not by reviewers.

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

## Security issues

Not in a public issue: see `SECURITY.md`.
