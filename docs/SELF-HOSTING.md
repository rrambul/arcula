# Self-hosting Arcula

Arcula runs as four containers: Postgres, the API, the web app and Caddy, the only one reachable
from outside. Everything stays on your server. Nothing of yours is sent anywhere unless you turn it on (email, AI, off-site backups, Google Drive, error reports). One request is on by default and carries no data of yours: the API asks the Banco Central do Brasil for the public CDI and IPCA rates. `MARKET_RATES=off` stops it, and then the API and web containers make no request outside your server (see [Market rates](#market-rates-on-by-default)). There is no analytics, and the images turn off the telemetry and update checks of the tools inside them: the Prisma CLI, which migrates the database at every API start, and Next.js.

What still reaches outside is not the app: Caddy asks Let's Encrypt for a certificate when it serves a domain over HTTPS, `docker compose pull` downloads the images from GitHub's registry, and building the images yourself downloads packages from npm and the app's font from Google Fonts.

## Requirements

- A machine with Docker and Docker Compose: a mini PC, a NAS, a Raspberry Pi 4 or 5 (64-bit), or a
  small VPS. 1 GB of free memory is enough for a household.
- The images are built for `amd64` and `arm64`.

## Install

1. Make a folder and download two files from the latest release:

   ```bash
   mkdir arcula && cd arcula
   curl -fLO https://github.com/rrambul/arcula/releases/latest/download/compose.yml
   curl -fL -o .env https://github.com/rrambul/arcula/releases/latest/download/env.example
   ```

2. Edit `.env`. Three values are required:

   | Variable | What to put |
   |---|---|
   | `APP_URL` | The address you will open, such as `http://192.168.1.10` or `https://money.example.com` |
   | `AUTH_SECRET` | `openssl rand -hex 32` |
   | `POSTGRES_PASSWORD` | `openssl rand -hex 16` |

   Also set `BACKUP_ENCRYPTION_KEY` (`openssl rand -hex 32`) and keep a copy of it somewhere other
   than the server.

3. Start it:

   ```bash
   docker compose up -d
   ```

4. Find the setup code the API printed when it started:

   ```bash
   until docker compose logs api | grep "setup code"; do sleep 3; done
   ```

   Open `APP_URL`: the first visit asks for that code and creates the admin account. The code
   proves you run the server; without it, whoever found a fresh install first could claim it.

5. Invite the rest of the household from **Settings > Users > Invite someone**. Each invite link
   works once, for 7 days. Every person sees only their own data.

## HTTPS

Use HTTPS for anything but a quick test. Without it the sign-in cookie is not protected on the
network, and phones refuse to install the app (browsers allow service workers and installing only
on secure origins).

Once `APP_URL` starts with `https://`, use only that address, on computers too: the sign-in cookie
is no longer accepted over plain `http://`.

Caddy always runs in front of Arcula (it is the only container with ports). It also writes each
visitor's real address into the request, replacing any a client made up, so the per-address limits
on password guessing hold. Pick one:

### A. A public domain (the simplest)

Point a DNS name at your server, open ports 80 and 443, then in `.env`:

```bash
SITE_ADDRESS=money.example.com
APP_URL=https://money.example.com
```

and restart (`docker compose up -d`). Caddy gets and renews a Let's Encrypt certificate on its own.

### B. Tailscale (no open ports, nothing public)

[Tailscale](https://tailscale.com) is a private network between your own devices, so a phone reaches
Arcula from anywhere and nobody else can.

1. Install Tailscale on the server and sign in. On Linux, run the `tailscale` commands below with
   `sudo`.
2. Give the server a name, such as `arcula`: `tailscale set --hostname=arcula`. Do this before the
   next step: the name is part of the address you will open, and certificate names are public, so
   don't leave a person's name in it.
3. In the Tailscale admin console, under **DNS**, turn on **MagicDNS** and **HTTPS Certificates**.
4. In `.env`, set the port Caddy listens on and the new address, then restart
   (`docker compose up -d`):

   ```bash
   HTTP_PORT=8080
   APP_URL=https://arcula.<tailnet>.ts.net
   ```

5. Share it with your devices. The first time, the command prints a link to turn Serve on:

   ```bash
   tailscale serve --bg 8080
   ```

   Use `serve`, never `funnel`: `funnel` opens Arcula to the whole internet.
6. Install the Tailscale app on each phone, sign in to the same account (or one you invited to your
   tailnet) and turn it on. Then open `APP_URL` on the phone.

### C. Your own reverse proxy or a local CA

Any proxy that terminates TLS works (nginx, Traefik, Nginx Proxy Manager, a Synology reverse
proxy). Point it at Caddy's port (`HTTP_PORT`, 80 by default) and set `APP_URL` to the HTTPS
address. Caddy then sees your proxy's address for every visitor, so the per-address limits become
one shared limit; the per-account limit on failed sign-ins still applies. For a LAN-only setup, a
local CA such as [mkcert](https://github.com/FiloSottile/mkcert) or step-ca works, once each phone
trusts its root certificate.

## Phones

Arcula is a web app you install, with no app store. Set up HTTPS first: the icon keeps the address
you installed it from.

- **Android:** in Chrome, Edge or Samsung Internet, tap **Install** on the banner, or ⋮ >
  **Install app**. In Firefox, open the menu and tap **Install** or **Add to Home screen**.
  Long-press the icon for **Add transaction**.
- **iPhone and iPad:** in Safari, Chrome, Edge or Firefox, tap **Share**, then **Add to Home
  Screen**. Before iOS 16.4, only Safari can do this.
- **Computer:** in Chrome or Edge, use the install icon in the address bar. In Safari on a Mac, use
  **File > Add to Dock**.

The installed app can ask you to sign in once more, because it may not share the browser's session.
When it can't reach the server, it shows the last data it loaded, read-only. Changes need a
connection, so the server has to be on and awake: a laptop that sleeps takes Arcula with it. After you upgrade the server, the app offers **Reload** for the new version.

iOS clears a web app's storage after a few weeks without use. Your data lives on the server, so
nothing is lost: the app signs you in again.

## Backups

A snapshot of the whole database is written every day at 05:00 UTC to the `backups` volume, and
the last 30 are kept (`BACKUP_RETENTION`). To write one now (before an upgrade, say):

```bash
docker compose exec api node dist/cli/backup-now.js
```

Snapshots contain every account, password hashes included. Set `BACKUP_ENCRYPTION_KEY` and they are
encrypted (AES-256-GCM).

The `backups` volume is on the same disk as the database, so it protects against mistakes and bad
upgrades, not against losing the disk. For an off-site copy, add an S3-compatible bucket in `.env`
(`BACKUP_S3_*`): Backblaze B2, Cloudflare R2, AWS S3 or your own MinIO. Each snapshot is written to
both places.

To copy the snapshots out of the volume:

```bash
docker compose cp api:/backups ./arcula-backups
```

### Restore

A snapshot restores into a new, empty install, before anyone has signed up:

```bash
# on the new server, with the same BACKUP_ENCRYPTION_KEY in .env
docker compose up -d
docker compose cp ./arcula-2026-12-20T05-00-00-000Z-ab12cd.json.gz.enc api:/backups/
# snapshots are readable only by their owner, so hand the copy to the app's user
docker compose exec -u root api chown appuser /backups/arcula-2026-12-20T05-00-00-000Z-ab12cd.json.gz.enc
docker compose exec api node dist/cli/restore-backup.js /backups/arcula-2026-12-20T05-00-00-000Z-ab12cd.json.gz.enc
```

Everyone signs in again with their old password. Google Drive connections are not in snapshots:
connect again in Settings.

## Upgrade

```bash
docker compose pull && docker compose up -d
```

The API applies database migrations when it starts. If a migration fails, the API container stops
instead of running on a database it does not expect: check `docker compose logs api`, and pin the
previous version with `ARCULA_VERSION` in `.env` while you report it. Write a backup before a big
upgrade.

## Locked out

If nobody can sign in, make a one-time reset link from the server:

```bash
docker compose exec api node dist/cli/reset-password.js you@example.com
```

## Email (optional)

Without email, the admin makes password reset links in **Settings > Users**. With it, people reset
their own password from the sign-in page:

```bash
SMTP_URL=smtps://user:password@smtp.example.com:465
MAIL_FROM=Arcula <arcula@example.com>
```

## AI (optional, off by default)

The AI features (assistant, insights, monthly review, category suggestions, receipt scanning) send
the data they need to a model. Nothing is sent until you set `AI_PROVIDER`. Before a person's first
AI request, the app shows where their data goes.

### Local, with Ollama: no data leaves your network

```bash
AI_PROVIDER=openai-compatible
AI_BASE_URL=http://ollama:11434/v1
AI_MODEL=qwen2.5:7b
```

Start the bundled Ollama container and pull the model:

```bash
docker compose --profile ollama up -d
docker compose exec ollama ollama pull qwen2.5:7b
```

LM Studio, vLLM and llama.cpp's server work the same way: point `AI_BASE_URL` at their
OpenAI-compatible `/v1` address.

**Choosing a model.** The assistant reads your data through tool calls, so it needs a model that
supports them. Families with good tool-call support include Qwen 2.5 (`qwen2.5:7b`,
`qwen2.5:14b`), Llama 3.1 (`llama3.1:8b`) and Mistral Nemo; larger is more reliable. Small models
(3B and under) tend to call tools wrongly. If you find a model that works well, or one that does
not, please say so in an issue so this list can grow from real reports. Insights and category
suggestions work with any instruction-tuned model. `AI_MODEL_SMART` can name a bigger model for the
assistant and the review while `AI_MODEL` stays small.

**Tested.** `qwen2.5:7b` on an Apple M4 with 24 GB, through Ollama (2026-12-21): category
suggestion about 10 s on the first call, insights 9 s, health score and cash flow 3 s, the monthly
review 31 s, an assistant answer 10 to 15 s. The assistant's numbers were right, in English and
Portuguese, and it proposed a write that waited for approval. It also showed what a 7B model gets
wrong: it guessed a category name in the wrong language (the query tool now answers with the real
names, and the model retries), and the statement import filed a gas station under Food. Check the
import preview before you save it.

**Receipt scanning** needs a model that reads images. Set `AI_MODEL_VISION` (for example `llava` or
`qwen2.5vl:7b`); without it, the scan button is hidden.

A Raspberry Pi can run a 3B model slowly; a 7B model wants about 8 GB of RAM, and a GPU makes it
pleasant.

### Anthropic (data goes to Anthropic)

```bash
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
```

Optional overrides: `AI_MODEL_FAST`, `AI_MODEL_SMART`, `AI_MODEL_VISION`.

OpenRouter and other hosted OpenAI-compatible services also work as `openai-compatible` with
`AI_API_KEY`; your data then goes to that service.

## Google Drive sync (optional)

Arcula can write each month's transactions to a spreadsheet in your Drive. It needs your own Google
OAuth client, since the project has none to share: create one in Google Cloud Console (type "Web
application", redirect URI `APP_URL/settings/google-drive/callback`, the Drive "file" scope), then
set the four `GOOGLE_*` variables. Details: `docs/GOOGLE-DRIVE-SYNC.md`.

## Market rates (on by default)

The investments page projects your CDI-linked positions at today's CDI rate and compares your
yearly return with the CDI and with inflation (IPCA). For that the API asks the Banco Central do
Brasil's public API (`api.bcb.gov.br`) for the published rates, and keeps each answer for an hour
(today's rate) or six hours (the history). A request names only the rate series and a date range:
no account, amount or other data of yours.

To make sure Arcula sends nothing out, turn it off:

```bash
MARKET_RATES=off
```

The API then makes no request. Projections use a built-in CDI rate, and the app says so where it
shows the rate; the "% of CDI" figure compares with that built-in rate, and the comparison with
inflation is left out. The value is `on` (the default) or `off`; anything else stops the API at
start, so a typo never leaves the lookups on.

## Error reports (optional)

Set `SENTRY_DSN` to a Sentry or self-hosted [GlitchTip](https://glitchtip.com) project to receive
API errors. Off by default.

## Settings reference

Every variable is in `.env.example`, with a comment. The ones that make the server reach outside:

| Variable | Default | Sends what, where |
|---|---|---|
| `MARKET_RATES` | `on` | Asks `api.bcb.gov.br` for the public CDI and IPCA rates; none of your data. `off` stops it |
| `SMTP_URL` | off | Reset emails to your mail server |
| `AI_PROVIDER` | off | What each AI feature needs, to the model you chose (stays on your network with a local one) |
| `BACKUP_S3_*` | off | Backup snapshots (encrypted when `BACKUP_ENCRYPTION_KEY` is set) to your bucket |
| `GOOGLE_*` | off | Each month's transactions, to your Google Drive |
| `SENTRY_DSN` | off | API errors, to your Sentry or GlitchTip |
