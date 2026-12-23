# 0011. Nothing leaves the server by default

## Context

A finance app holds the most private numbers a household has. People self-host to keep them.

## Decision

No analytics. Error reporting, email, AI, off-site backups and Google Drive are off until the admin
configures them. AI needs `AI_PROVIDER` set explicitly (an API key alone does nothing), can run on
a local OpenAI-compatible server, and the app tells each user once where their data goes before
they use it. The browser contacts only its own origin (the CSP's `connect-src` is `'self'`).

## Consequences

Features that need an outside service degrade cleanly when it is off. A new outside service needs
the same treatment: off by default, explained in `docs/SELF-HOSTING.md`.

One request is on by default and carries no user data: the public CDI and IPCA rates from the Banco
Central do Brasil, for the investment projections. `MARKET_RATES=off` stops it (added 2026-12-23).
The images also turn off the telemetry of the tools inside them (the Prisma CLI's update check,
Next.js and the Sentry build plugin), and `pnpm check:telemetry` keeps it that way.
