# Database Backup & Restore

How Arcula's backups work, for developers. The operator's short version (what to set, how to copy snapshots off the server, how to restore) is in [`SELF-HOSTING.md`](./SELF-HOSTING.md#backups).

| Layer | What | Setup | Protects against |
|---|---|---|---|
| **1. Local snapshot** | Daily JSON snapshot of the database → `BACKUP_DIR` (the `backups` volume in `compose.yml`) | Already on in `compose.yml` | App bugs, bad migrations, accidental deletes |
| **2. Off-site snapshot** | The same file → an S3-compatible bucket (MinIO, Backblaze B2, Cloudflare R2, AWS S3) | `BACKUP_S3_*` in `.env` | Losing the server or its disk |
| **3. Per-user export** | `GET /api/profile/export` (JSON) | Already built | Data portability — not disaster recovery |

## The snapshot

`BackupService` (`apps/api/src/modules/backup/backup.service.ts`) runs a **@Cron daily at 05:00 UTC**, on demand from an admin (`POST /api/backup/run`), and from the command line (`node dist/cli/backup-now.js`). Each run:

1. reads every table in `BACKUP_TABLES` in one database transaction (Prisma): `users` (with the password hashes, so a restore brings the logins back), `instanceSettings`, `profiles` and all the finance data, including chat threads/messages and assistant memories. Left out on purpose: sessions (`refresh_tokens`), reset links and invites (short-lived: after a restore everyone signs in again), the `proposed_actions` queue (queued writes, not user data), and `google_drive_connections` / `drive_month_sheets`, so a snapshot never holds a Google credential (after a restore the user connects Google Drive again),
2. serializes to JSON (`{ version: 1, tables }`; Decimals as strings, dates as ISO) and gzips it,
3. encrypts it when `BACKUP_ENCRYPTION_KEY` is set (see **Encryption**),
4. writes `arcula-<ISO timestamp>-<6 hex>.json.gz` (or `.json.gz.enc`) to every target from `targetsFromEnv` (`backup-storage.ts`). Every target gets its copy even when another one fails; the run fails if any did,
5. **the daily cron only**: prunes each target to the newest `BACKUP_RETENTION` snapshots (default 30; plain and encrypted count together). An on-demand run never prunes, so a manual trigger can only add a snapshot, never remove one.

With no target set it logs a warning and skips (the admin route answers `{ "skipped": true }`, the CLI exits 1). Only one snapshot runs at a time in an API process: a trigger that arrives while one is running is skipped.

### Targets (`backup-storage.ts`)

| Target | Set by | Notes |
|---|---|---|
| `LocalDirTarget` | `BACKUP_DIR` (`compose.yml` sets `/backups`, a named volume) | Files are written with mode `0600` and never overwrite an existing name |
| `S3Target` | `BACKUP_S3_BUCKET`, `BACKUP_S3_ACCESS_KEY_ID`, `BACKUP_S3_SECRET_ACCESS_KEY` (all three); optional `BACKUP_S3_ENDPOINT`, `BACKUP_S3_REGION` (default `us-east-1`), `BACKUP_S3_PREFIX` | `@aws-sdk/client-s3`; path-style URLs when an endpoint is set (MinIO and most self-hosted services need them) |

Both list only file names that look like snapshots (`isSnapshotName`), so pruning never touches anything else in the folder or bucket.

> **Limitation — read this:** the local folder is on the same disk as the database. It protects against mistakes and bad migrations, but not against losing the disk or the server. Add an S3 target, or copy the volume somewhere else on a schedule.

### On-demand trigger (`POST /api/backup/run`)

`@AdminOnly()`: a member gets **403**. It returns only metadata (`paths`, `sizeBytes`, `encrypted`, `tableCounts`) — never the data — or `{ "skipped": true }` when no target is set or another snapshot is running.

The same from inside the API container, without signing in:

```bash
docker compose exec api node dist/cli/backup-now.js
```

### Encryption

Set `BACKUP_ENCRYPTION_KEY` to a **32-byte key**, encoded as 64 hex characters or base64 (`openssl rand -hex 32`). With it set, the gzip is encrypted with **AES-256-GCM** before it is written and the file is named `*.json.gz.enc`. The file body is, concatenated:

```
iv (12 bytes, random per snapshot) || GCM auth tag (16 bytes) || ciphertext
```

Without the variable, snapshots are plain `*.json.gz` — and they hold every account's data and password hashes, so `.env.example` asks for a key. A malformed key makes the API **refuse to boot** rather than silently fall back to plaintext. Keep a copy of the key somewhere other than the server (a password manager): a snapshot is useless without it. Rotating the key only affects new snapshots; old `.enc` files still need the key they were written with.

## Restore

`restore-backup` (`apps/api/src/cli/restore-backup.ts`, core in `src/modules/backup/restore-snapshot.ts`) loads a snapshot into **a new, empty install**: it refuses when the database already has an account, because merging two sets of users would mix their data. Start the new install (the API migrates the schema on start), do not open the setup page, then:

```bash
# with the same BACKUP_ENCRYPTION_KEY in .env as the install that wrote the snapshot
docker compose cp ./arcula-<stamp>.json.gz.enc api:/backups/
docker compose exec -u root api chown appuser /backups/arcula-<stamp>.json.gz.enc   # the copy arrives as root's, mode 0600
docker compose exec api node dist/cli/restore-backup.js /backups/arcula-<stamp>.json.gz.enc
```

The command detects `.enc` by extension, decrypts with `BACKUP_ENCRYPTION_KEY`, gunzips, then inserts the tables in foreign-key order (`RESTORE_ORDER`) with `createMany({ skipDuplicates: true })`. All of it runs in one database transaction under the same advisory lock as first-run setup, so a setup can't slip in between the "no accounts" check and the restored users, and a failed restore leaves the install empty instead of half-filled. Everyone then signs in with their old password; sessions do not survive a restore. A table added to `BACKUP_TABLES` must also go in `RESTORE_ORDER` and `DELEGATE` — `restore-snapshot.ts` checks itself against the list.

`apps/api/test/integration/backup-restore.int-spec.ts` proves the round trip on Postgres: every login and row comes back on an empty install, rows that point at each other included (a category at its budget, a transaction at its investment), a restore into an install with accounts is refused, an encrypted snapshot needs its key, and the CLI writes a snapshot or says that no target is set.

## Testing restores (do this!)

Restore the latest snapshot into a throwaway install now and then and check that you can sign in and see your data — a backup you've never restored isn't a backup. A second compose project on the same machine works:

```bash
mkdir restore-test && cd restore-test
cp ../compose.yml ../.env .          # same BACKUP_ENCRYPTION_KEY
docker compose -p arcula-restore-test up -d postgres api
docker compose -p arcula-restore-test cp ../arcula-<stamp>.json.gz.enc api:/backups/
docker compose -p arcula-restore-test exec -u root api chown appuser /backups/arcula-<stamp>.json.gz.enc
docker compose -p arcula-restore-test exec api node dist/cli/restore-backup.js /backups/arcula-<stamp>.json.gz.enc
docker compose -p arcula-restore-test down -v
```
