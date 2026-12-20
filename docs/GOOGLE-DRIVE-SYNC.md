# Google Drive Sync

Arcula copies each user's transactions to Google Sheets. Each month gets its own spreadsheet, in a folder called "Arcula" in the user's Drive.

Written 2026-10-29.

## What the user sees

1. In **Settings → Google Drive**, the user clicks **Connect Google Drive**.
2. Google shows its consent screen. The app asks for `drive.file`, `openid` and `email` only.
3. Google sends the user to `/settings/google-drive/callback`. That page sends the code to the API, runs the first sync, and goes back to Settings.
4. The card shows the Google email, the last sync time, the number of months in Drive and a link to the folder.
5. **Automatic sync** is on by default. The sheets then update within about 10 minutes of a change.
6. **Sync now** syncs at once. **Disconnect** stops the sync and revokes the access. The files stay in Drive.

## Rules

- The sync goes **one way**: from the app to Drive. Each sync writes the whole first tab again, so edits in Sheets are lost. Tabs that the user adds are not touched.
- The sheet includes the investment and goal deposit rows. The "Linked" column marks them.
- Expenses are negative, so the total under "Amount" is the net for the month.
- Months more than 12 months in the future stay out of Drive.
- One run writes 12 months at most, and starts no new month after 5 minutes. The rest wait for the next run. With automatic sync off, the user clicks **Sync now** again.
- Months closest to the current month are written first, so recent months land before old history.
- The cron runs every 10 minutes. It syncs the users with automatic sync on and status `ACTIVE`, one after another, least recently synced first. A failure for one user does not stop the others. A cron run that is still going when the next one is due makes the next one skip.

## How the sync finds changed months

The app does not mark months as changed when it writes a transaction, because transactions are written from too many places. Instead, one SQL query (`PrismaDriveSheetDao.getMonthFingerprints`) groups the user's transactions by month and returns, for each month:

- the row count
- the sum of the amounts
- the latest `updated_at` among the month's transactions
- an md5 hash of the category, card and goal name that each row shows

The app hashes these values with the locale and `SHEET_LAYOUT_VERSION`. When the hash differs from the hash stored in `drive_month_sheets`, the app writes that month again.

| Change | What moves |
|---|---|
| New transaction | count |
| Deleted transaction (also a cascade) | count |
| Edited transaction, also in raw SQL (`updateEach` sets `updated_at`) | latest update |
| Renamed category, card or goal | names hash |
| Deleted card or goal (the FK sets the link to null and does not touch `updated_at`) | names hash (the name reads as empty) |
| A category's color, a card's limit, or any other field the sheet does not show | nothing, so no rewrite |
| New sheet columns or format | bump `SHEET_LAYOUT_VERSION` |

A month whose last transaction is deleted is written once more, with no rows.

When no month changed, a run takes no lock, makes no Google call and writes nothing. This is the usual answer to the cron.

"Current month" is computed in `America/Sao_Paulo` (`HOME_TIME_ZONE`). It decides which months come first and where the 12-month horizon ends.

## Errors

| Case | What happens |
|---|---|
| The user deleted a spreadsheet, moved it to the trash, or deleted its first tab | The app makes a new one for that month. It finds trashed spreadsheets with one Drive query per run. |
| The user deleted or trashed the folder | The app makes a new folder and writes every month again. |
| Google refuses the refresh token (`invalid_grant`) | Status changes to `REVOKED`. The card shows **Connect again**. The cron skips the user. |
| HTTP 429, or 403 with "rate limit" | The run stops. What it wrote stays written. The next run continues. |
| Any other Google error on one month | The run continues with the other months. `lastError` stores the first message, and a manual sync answers 502. The failed month stays due. |
| Two syncs for one user at the same time | `claimSync` is a conditional update on `sync_locked_until`. Only one sync wins. The other answers 409. A lock expires after 15 minutes. A run releases only its own lock. |
| The user disconnects, or connects another account, while a sync runs | Month rows belong to a connection (`connection_id`, cascade). The run's bookkeeping (`record`) is keyed by its connection id and does nothing once that row is gone. A month row that the run tries to save fails on the foreign key, so it can never land on the new connection. |
| The user connects a different Google account | The old connection is deleted, and its month rows go with it. The new connection starts fresh: new folder, no last sync time, no lock. The old account's access is revoked. |
| The user connects the same Google account again | The connection keeps its folder and month rows. The old token is not revoked, because that would revoke the new token too. |
| The stored token can't be decrypted (the key changed) | Status, settings and disconnect still work, because they never decrypt the token. A sync marks the connection `REVOKED`, and the user connects again. |

## Security

- **Scope:** `drive.file` gives access only to the files that the app creates. Google classes it as non-sensitive, so the app does not need a security review.
- **Refresh tokens** are stored AES-256-GCM encrypted with `GOOGLE_TOKEN_ENCRYPTION_KEY`. The entity does not carry the token. Only a sync, a disconnect and an account switch read it, through `findRefreshToken`.
- **OAuth state** is the user id and an expiry time (15 minutes), encrypted and authenticated with the same key. The API rejects a state that was made for another user. This stops a link that would finish another person's consent and connect their Google account to this user.
- **No browser access:** the browser never reads either table. The API reports the status itself (`GET /api/google-drive`), and no route returns the token.
- **Backups:** snapshots leave out both tables, so a backup never holds a Google credential.
- **Account deletion** revokes the Google access before the `users` row is deleted and the rows cascade away. This is best effort: the cascade removes the token either way.
- **Formula injection:** cells are written as `stringValue`, so a title that starts with `=` stays text.

## Setup (Google Cloud Console)

1. Create a project at <https://console.cloud.google.com>.
2. Go to **APIs & Services → Library**. Enable the **Google Drive API** and the **Google Sheets API**.
3. Go to **Google Auth Platform → Branding** (the OAuth consent screen). Set user type **External**, then enter the app name, the support email and the developer contact.
4. Go to **Data access**. Add these scopes: `.../auth/drive.file`, `openid`, `.../auth/userinfo.email`.
5. Go to **Audience**. While the app is in "Testing", add each Google account that will connect (up to 100). To open it to everyone, publish the app. Because `drive.file` is non-sensitive, Google checks only the branding.
6. Go to **Clients → Create client**. Set type **Web application**. Under **Authorized redirect URIs**, add:
   - `http://localhost:3000/settings/google-drive/callback`
   - `https://<your Arcula address>/settings/google-drive/callback` (the same origin as `APP_URL`)
7. Copy the client id and the secret.

## Environment variables (API)

| Variable | Value |
|---|---|
| `GOOGLE_CLIENT_ID` | From step 7 |
| `GOOGLE_CLIENT_SECRET` | From step 7 |
| `GOOGLE_REDIRECT_URI` | The callback URL for this environment. It must match step 6 exactly. |
| `GOOGLE_TOKEN_ENCRYPTION_KEY` | `openssl rand -hex 32`. Do not change it later: stored tokens stop decrypting, and users must connect again. |

If any of the four is missing, the feature is off: `GET /api/google-drive` returns `available: false`, and the other endpoints answer 503.

A malformed `GOOGLE_TOKEN_ENCRYPTION_KEY` stops the API at boot. This is by design, as with `BACKUP_ENCRYPTION_KEY`.

## Code map

| Part | File |
|---|---|
| Use cases | `apps/api/src/modules/google-drive/application/commands/*`, `queries/*` |
| Fingerprint and row queries (DAO) | `apps/api/src/modules/google-drive/infrastructure/daos/prisma-drive-sheet.dao.ts` |
| Lock (`claimSync` / `releaseSync`) | `apps/api/src/modules/google-drive/infrastructure/repositories/prisma-drive-connection.repository.ts` |
| Sheet content, fingerprint, month order | `apps/api/src/modules/google-drive/application/month-sheet.ts` |
| Google REST calls (fetch, no SDK) | `apps/api/src/modules/google-drive/infrastructure/services/google-apis-drive.gateway.ts` |
| Sheets `batchUpdate` body | `apps/api/src/modules/google-drive/infrastructure/services/sheets-requests.ts` |
| Token encryption, OAuth state | `apps/api/src/modules/google-drive/infrastructure/services/drive-cipher.ts` |
| Cron | `AutoSyncDriveUseCase` (`*/10 * * * *`), `application/commands/auto-sync-drive.use-case.ts` |
| Web card and callback page | `apps/web/src/features/google-drive/` |
| Integration tests (lock race, fingerprint SQL) | `apps/api/test/integration/google-drive-repositories.int-spec.ts` |
