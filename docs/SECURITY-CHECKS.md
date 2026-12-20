# Security checks

The `Security` workflow (`.github/workflows/security.yml`) runs on every push and PR to `master` and every Monday.

| Check | What fails it | Notes |
|---|---|---|
| gitleaks | A secret in any commit of the git history | Scans tracked content only. Run locally: `docker run --rm -v "$PWD":/repo ghcr.io/gitleaks/gitleaks:v8.30.1 git /repo --redact` |
| `pnpm audit --audit-level high` | A high or critical advisory in any workspace | Fix with `pnpm update -r` first. Pin an override to the package's current major (`"pkg@<x.y.z": "^x.y.z"`), never `>=`: an open range jumps majors (it once moved `effect` to 4.x and broke `prisma generate`). For a peer dependency (vite under vitest), an override has no effect: add the package as a direct dev dependency instead. |
| CodeQL (`security-extended`) | A finding in the API or web code | Runs only when the repository is public (CodeQL is free for public repositories only); the job is skipped on a private copy. |

## Ignored advisories

Each entry is in `pnpm.auditConfig.ignoreGhsas` in the root `package.json`. Remove it when its condition is met.

| Advisory | Package | Why it is ignored | Remove when |
|---|---|---|---|
| [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) | zod 3.x (API, web, shared-validators) | Memory use when a schema validates a very large array. Fixed only in zod 4.6.6, a major migration. The API caps a JSON body at 8 MB (`app.setup.ts`), which bounds the array size. | The move to zod 4 |
