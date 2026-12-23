# Security

Arcula holds people's financial data, so security reports get priority.

## Report a vulnerability

Do not open a public issue. Use GitHub's private reporting: the **Security** tab of this
repository, then **Report a vulnerability**. Include:

- what an attacker can do, and what they need first (an account, the same network, nothing);
- the steps or a request that shows it;
- the Arcula version (Settings > About, or the image tag).

You get an answer within 7 days. A confirmed issue is fixed in a release before it is described
in public, and you are credited unless you ask not to be.

## Supported versions

Only the latest release gets security fixes. Upgrade with
`docker compose pull && docker compose up -d`.

## What the project does to stay safe

- **Accounts:** passwords hashed with argon2id; sign-in tokens live 15 minutes; the long-lived
  refresh token is an httpOnly, SameSite=Strict cookie stored on the server only as a hash, rotated
  on each use, and a reused token signs out the whole session.
- **Guessing:** 5 sign-in attempts a minute per address (Caddy, in front of everything, supplies
  the real address); 10 failed sign-ins in 15 minutes lock an account for 15 minutes; the same
  answer, in the same time, for an unknown email and a wrong password; at most two password hashes
  run at once.
- **First run:** creating the admin account needs a one-time code printed in the server's log.
- **Forged requests:** the API reads JSON only and refuses auth requests another site started
  (`Sec-Fetch-Site`); it sends no CORS headers.
- **Ending access:** a password change or reset, or signing a device out, refuses every access token
  issued before it, at once.
- **Isolation:** every API route that takes an id answers 404 for another user's id. An
  integration test walks every such route on each change.
- **No data of yours leaves the server by default:** no analytics, no error reporting, no AI until
  the admin sets it up. The one request on by default fetches the public CDI and IPCA rates from
  the Banco Central, with no user data; `MARKET_RATES=off` stops it. The images keep the Prisma and
  Next.js telemetry off. The browser talks only to its own origin.
- **CI:** CodeQL, gitleaks over the history, `pnpm audit` for high and critical advisories, strict
  type-checked ESLint and dependency rules on every push.

## What you should do as the admin

- Serve Arcula over HTTPS (see `docs/SELF-HOSTING.md`). On plain HTTP the cookies are not Secure
  and anyone on the network can read the traffic.
- Keep `AUTH_SECRET`, `POSTGRES_PASSWORD` and `BACKUP_ENCRYPTION_KEY` out of version control, and
  keep a copy of the backup key somewhere other than the server.
- Set `BACKUP_ENCRYPTION_KEY`: snapshots contain every account, password hashes included.
