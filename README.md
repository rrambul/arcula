<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/arcula-lockup-dark.png">
    <img src="docs/brand/arcula-lockup-light.png" alt="Arcula" width="281">
  </picture>
</h1>

A personal finance app you run on your own server. Track spending, income, credit cards,
installment purchases (parcelas), budgets, savings goals and investments month by month, for one
person or a whole household, with none of your data leaving your server unless you choose to.

Built for Brazil first: Portuguese and BRL by default, parcelas and the CDI rate built in, with a
full English translation.

> Arcula (Latin, "little chest"): the household's money box.

## Why

- **Private by default.** No analytics, no tracking, no third-party sign-in. AI, email, off-site
  backups and Google Drive are all off until the admin turns them on. The one request on by
  default fetches the public CDI and IPCA rates from the Banco Central do Brasil, with none of your
  data; `MARKET_RATES=off` stops it. The images turn off the telemetry of the tools inside them
  (Prisma, Next.js), so with that setting the app makes no outside request.
- **Yours.** One `docker compose up` on a mini PC, a NAS, a Raspberry Pi or a VPS. Plain Postgres,
  daily encrypted backups, a restore command.
- **For a household.** Everyone gets their own account and sees only their own data. The admin
  invites people with one-time links.
- **On your phone.** Install it from the browser as an app (Android and iPhone), with no app store.
  The last data stays readable offline.

## Features

- **Dashboard**: income, expenses and balance for the month; planned versus paid; budget use;
  spending by category; a 6-month trend; how much you can still spend, day by day, after setting
  aside investments and fixed bills; how much of future income is already promised to parcelas
  and recurring bills.
- **Transactions**: expenses and income with categories, status (planned, paid, received,
  overdue), recurring series, tags, card statements, CSV and PDF export.
- **Installment purchases**: split a purchase across months on the right card; plan a purchase
  before you make it and see what it does to every month; reschedule or edit the unpaid parcelas.
- **Statement import**: CSV import with installment detection and a preview before anything is
  saved.
- **Budgets**: groups of categories, investments or goal deposits, with a monthly target and
  per-month overrides.
- **Goals (Cofrinhos)**: savings goals with targets, deadlines and deposits.
- **Investments**: positions with deposits, withdrawals, income and market value; XIRR returns;
  projections against the live CDI rate.
- **Wishlist and shopping lists**: plan purchases into months and see if they fit.
- **Projection**: month-by-month savings after planned expenses and the wishlist.
- **Optional AI** (local or hosted): an assistant that reads your data and only *proposes*
  changes for you to approve, monthly insights and review, anomaly detection, a health score,
  budget suggestions, a cash-flow forecast, category suggestions and receipt scanning. Works with
  Ollama and other local servers, so the data can stay on your network.
- **Guides**: help for every page, coachmark tours and a Learn hub.

## Install

You need Docker with Compose. Full guide, with HTTPS, phones, backups and AI:
[docs/SELF-HOSTING.md](docs/SELF-HOSTING.md).

```bash
mkdir arcula && cd arcula
curl -fLO https://github.com/rrambul/arcula/releases/latest/download/compose.yml
curl -fL -o .env https://github.com/rrambul/arcula/releases/latest/download/env.example
# edit .env: APP_URL, AUTH_SECRET (openssl rand -hex 32), POSTGRES_PASSWORD
docker compose up -d
until docker compose logs api | grep "setup code"; do sleep 3; done
```

Open `APP_URL`, enter the setup code, and create the admin account. Then invite the household from
**Settings > Users**.

### On your phone

Serve Arcula over HTTPS first (the guide shows three ways). Then:

- **Android**: open it in the browser and tap **Install** (in Firefox, from the menu).
- **iPhone/iPad**: open it in Safari, Chrome, Edge or Firefox, tap **Share**, then **Add to Home
  Screen**.

To reach it away from home without opening it to the internet, see
[Tailscale](docs/SELF-HOSTING.md#b-tailscale-no-open-ports-nothing-public).

## Develop

Needs Node 22 or later (CI and the images use Node 24 LTS), pnpm 10 and Docker. See [CONTRIBUTING.md](CONTRIBUTING.md).

```bash
pnpm install && pnpm db:generate
pnpm dev     # web on :3000, API on :3001
```

| Part | Technology |
|---|---|
| Web | Next.js 15, React 19, Tailwind CSS 4, shadcn/ui, TanStack Query, next-intl (installable PWA) |
| API | NestJS 11 (DDD, clean architecture), Prisma 6, PostgreSQL 16 |
| Auth | Built in: argon2id, short-lived JWTs, rotating refresh tokens in httpOnly cookies |
| AI | Optional; Anthropic or any OpenAI-compatible server (Ollama, LM Studio, vLLM) |
| Quality | TypeScript strict, ESLint strict-type-checked, dependency-cruiser, Jest, Vitest, Playwright, Postgres integration tests, CodeQL, gitleaks |

Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Database: [docs/db-schema.md](docs/db-schema.md).

## Security

Report vulnerabilities privately: see [SECURITY.md](SECURITY.md).

## License

MIT. See [LICENSE](LICENSE). Arcula started as a fork of a hosted app; see [UPSTREAM.md](UPSTREAM.md).
