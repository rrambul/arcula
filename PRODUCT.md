# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary: self-hosters running a household's money.** Someone comfortable with Docker who wants
  the family's spending, card bills, installments (parcelas), budgets, goals and investments in one
  place, on a machine they own (mini PC, NAS, Raspberry Pi, VPS), instead of a spreadsheet or a
  hosted app that sees their bank data. They set it up once, then use it monthly with a partner or
  family, often from the phone.
- **Secondary: open-source contributors.** TypeScript developers (Next.js, NestJS, Prisma) looking
  for a well-tested project with good-first issues.
- **Market:** built for Brazil first (pt-BR and BRL by default, parcelas, CDI), with a full English
  translation; the open-source audience is international.

## Product Purpose

A personal finance app you run on your own server. It tracks a household's month: what came in,
what went out, what is still due, how much is still free to spend, and how plans (parcelas,
wishlist, goals, investments) change the coming months. Success: a household replaces its
spreadsheet with Arcula and keeps using it every month, with no data leaving their server.

## Positioning

- Self-hosted and private by default: no analytics, no tracking, no third-party sign-in; AI,
  email, off-site backups and Google Drive are off until the admin turns them on.
- Built around how Brazilian households actually pay: parcelas on credit cards, card statements
  (faturas), the CDI rate, Tesouro and CDB investments.
- Optional AI that can run fully local (Ollama or any OpenAI-compatible server) and only
  *proposes* changes for the user to approve.
- One `docker compose up`; plain Postgres; encrypted daily backups and a restore command.
- A household app: each person has their own account and sees only their own data; the admin
  invites people with one-time links.

## Operating Context

- Install: Docker Compose on the user's own machine; HTTPS through the bundled Caddy or their own
  proxy; phones install the PWA from the browser (Android Chrome, iPhone Safari), no app store.
- Monthly ritual: pay the card bill, check what is left to spend, plan next month's parcelas and
  wishlist, review goals and investments.
- Evaluation: a self-hoster reads the README or landing page, checks privacy claims and the
  install steps, maybe looks at screenshots and the repo's code quality, then runs it.

## Capabilities and Constraints

- Features (shipped): dashboard (still-to-spend, plan status, projected balance, breakdowns,
  6-month trend), transactions (status, recurring series, tags, CSV/PDF export), installment
  purchases (planned purchases, reschedule), credit cards and statements, CSV statement import,
  budgets, goals (Cofrinhos), investments (movements, XIRR, CDI projections), wishlist and
  purchase lists, savings projection, optional AI (assistant, insights, monthly review, anomalies,
  health score, budget suggestions, cash-flow forecast, categorization, receipt scanning), guides,
  installable PWA with offline read-only data, users and invites, backups (local or S3).
- Status: **beta** (`0.3.0-beta.1`). The owner chose to stay in beta; never present it as 1.0 or
  stable.
- License: MIT. Repository: https://github.com/rrambul/arcula. Install files come from the latest
  GitHub release; images on GHCR (`ghcr.io/rrambul/arcula-api`, `arcula-web`).
- The landing page is a static site in `site/`, served by GitHub Pages
  (delegated: plain HTML/CSS, no framework, so it costs nothing to host and nothing to maintain).
- UI vs code naming: the UI says Goals/Cofrinhos, Income and Budgets; the code says Fund,
  RECEIVABLE and BudgetGroup.

## Brand Commitments

- Name: Arcula (Latin, "little chest": the household's money box).
- Binding identity in `docs/BRAND.md`: the Strongbox chest mark from
  `apps/web/src/lib/brand/mark.ts`; ink `#15171C` and one ultramarine accent `#2D3AAE` (dark
  `#9AA3FF`) on warm paper `#F7F6F3`; Manrope for everything; ordinary spending in ink with a
  minus sign, red only for real problems; never emerald, never a mascot or face on the chest.
- Voice: plain, direct, honest about what is and is not encrypted (backups are encrypted; the live
  database is not encrypted at rest by Arcula).

## Evidence on Hand

- The running app (local Docker stack) for real screenshots, with demo data that must be labeled
  as demo data.
- README, `docs/SELF-HOSTING.md`, `CONTRIBUTING.md`, `SECURITY.md`, 11 ADRs in `docs/adr/`.
- Quality facts that are true and checkable in the repo: TypeScript strict, strict ESLint,
  dependency-cruiser rules, Jest/Vitest/Playwright suites, Postgres integration tests, coverage
  gates, gitleaks, dependency audit, CodeQL.
- Brand assets: `docs/brand/` (lockups, social preview) and the mark geometry.
- Absent, never invent: users or household counts, testimonials, stars, press, benchmarks,
  security audits by third parties, a hosted demo.

## Product Principles

1. The data stays where the household keeps it; anything that leaves the server is off until the
   admin turns it on, and the app says so plainly.
2. Calm over alarm: a household budget is not an emergency; red is kept for real problems.
3. Built for how people really pay in Brazil, not translated from a US app.
4. Honest claims: say what is true today (beta, what is encrypted, what AI sends where).
5. Easy to run, easy to leave: one compose file, plain Postgres, export everything.

## Accessibility & Inclusion

- Text pairs at 4.5:1 or better in light and dark; money colours never carry meaning alone (sign
  or label on every amount); 24 px minimum tap targets; works at 375 px; English and Portuguese.
