# Database Backup & Restore

Arcula's production data lives in PostgreSQL 16 on Supabase. Backups are layered:

| Layer | What | Setup | Purpose |
|---|---|---|---|
| **0. In-app snapshot** (active) | Daily JSON snapshot of every table → private **Supabase Storage** bucket | **None** — uses the service-role key the API already has | Guards against app bugs, bad migrations, accidental deletes |
| **1. Supabase managed** (recommended) | Automated daily backups + optional PITR | You, in the Supabase dashboard (needs Pro) | Full/point-in-time restore of the whole DB |
| **2. Off-site** (optional, true DR) | Encrypted dump to storage outside Supabase | One-time external bucket + secrets | Survives loss of the whole Supabase project |
| **3. Per-user export** | `GET /api/profile/export` (JSON) | Already built | Data portability / LGPD — not DR |

## Layer 0 — In-app snapshot (zero setup, already running)

`BackupService` (`apps/api/src/modules/backup/`) runs a **@Cron daily at 05:00 UTC**
(and on demand via `POST /api/backup/run`, see below). Each run:

1. reads every table in one DB transaction (Prisma) — all user data including
   chat threads/messages and assistant memories (the list is `BACKUP_TABLES` in
   `backup.service.ts`). Three tables are deliberately left out: the transient
   `proposed_actions` queue, and `google_drive_connections` /
   `drive_month_sheets`, so a snapshot never holds a Google credential (after a
   restore the user connects Google Drive again),
2. serializes to JSON (Decimals as strings, dates as ISO) and gzips it,
3. optionally encrypts it (see **Encryption at rest**),
4. uploads to the private `db-backups` Supabase Storage bucket under
   `snapshots/arcula-<timestamp>.json.gz` (or `.json.gz.enc`; the bucket is
   created automatically),
5. **the daily cron only**: prunes to the newest 30 snapshots (plain and
   encrypted count together). An on-demand run never prunes, so a manual
   trigger can only add a snapshot, never remove one.

It uses `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`, which the API already has —
**nothing to configure**. If those are unset (e.g. locally) it logs a warning and
skips. Only one snapshot runs at a time in an API process: a trigger that arrives
while one is running is skipped.

### On-demand trigger (`POST /api/backup/run`)

The endpoint is behind the normal auth guard **and** an allow-list:
`BACKUP_ADMIN_USER_IDS` is a comma-separated list of Supabase user UUIDs. Anyone
not on it gets **403**, and when the variable is unset or empty the endpoint is
disabled for everyone. It returns only metadata (`path`, `sizeBytes`,
`encrypted`, `tableCounts`) — never the data — or `{ "skipped": true }` when the
Supabase variables are unset or another snapshot is running.

```bash
curl -X POST "$API_URL/api/backup/run" -H "Authorization: Bearer <your-supabase-jwt>"
```

### Encryption at rest (optional)

Set `BACKUP_ENCRYPTION_KEY` to a **32-byte key**, encoded as 64 hex characters or
base64 (`openssl rand -hex 32`). With it set, the gzip is encrypted with
**AES-256-GCM** before upload and the object is named `*.json.gz.enc`. The file
body is, concatenated:

```
iv (12 bytes, random per snapshot) || GCM auth tag (16 bytes) || ciphertext
```

Without the variable, snapshots are plain `*.json.gz`. A malformed key makes the
API **refuse to boot** rather than silently fall back to plaintext. Keep the key
somewhere other than the Supabase project (a password manager, the Railway
variable itself) — a snapshot is useless without it. Rotating the key only
affects new snapshots; old `.enc` files still need the key they were written
with.

> **Limitation — read this:** the snapshot lives in the **same Supabase project**
> as the database. It fully protects against the common disasters (a bad
> migration, an app bug, accidental deletes — restore from a snapshot), but **not**
> against losing the entire Supabase project/account. For that, add Layer 1 and/or
> Layer 2 below.

### Restore a snapshot

Download a snapshot from the `db-backups` bucket (Supabase dashboard → Storage, or
the Storage API with the service-role key), then restore into an **empty** database
(ideally a fresh Supabase project, whose roles/extensions the schema expects):

```bash
DATABASE_URL="<target-direct-url>" \
  npx tsx apps/api/scripts/restore-snapshot.ts ./arcula-<timestamp>.json.gz

# encrypted snapshot: also pass the key it was written with
DATABASE_URL="<target-direct-url>" BACKUP_ENCRYPTION_KEY="<same key>" \
  npx tsx apps/api/scripts/restore-snapshot.ts ./arcula-<timestamp>.json.gz.enc
```

The script detects `.enc` by extension, decrypts, gunzips, then inserts tables in
foreign-key order using `skipDuplicates`, so it's safe to re-run. It restores app data (`public` schema); Supabase **Auth** users are
covered by Supabase itself / Layer 1.

## Layer 1 — Supabase managed backups (recommended)

In the Supabase dashboard → **Database → Backups**: enable **daily backups**
(requires the **Pro** plan; Free has none) and ideally **Point-in-Time Recovery**.
This is the highest-fidelity full-DB restore path.

## Layer 2 — Off-site (optional, true DR)

For protection against losing the whole Supabase project, copy backups somewhere
independent (e.g. Cloudflare R2 / S3) — a scheduled encrypted `pg_dump`, or syncing
the `db-backups` bucket out. This inherently needs a one-time external bucket +
credentials. It is not set up; a scheduled GitHub Actions workflow is one way to
add it.

## Testing restores (do this!)

Periodically restore the latest snapshot into a throwaway database and sanity-check
row counts — a backup you've never restored isn't a backup.

```bash
docker run -d --name pg-restore-test -e POSTGRES_PASSWORD=pw -p 5433:5432 postgres:16
# app data only needs a plain DB; a fresh Supabase project is closer to production
DATABASE_URL="postgresql://postgres:pw@localhost:5433/postgres" \
  npx tsx apps/api/scripts/restore-snapshot.ts ./arcula-<timestamp>.json.gz
docker rm -f pg-restore-test
```
