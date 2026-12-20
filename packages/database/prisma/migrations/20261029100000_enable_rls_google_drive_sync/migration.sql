-- Row-Level Security for the Google Drive sync tables.
--
-- DELIBERATELY NO POLICIES. Every other user table grants the authenticated
-- role access to its own rows, because there the row IS the user's data and
-- PostgREST access matches what the REST API already allows.
--
-- google_drive_connections holds an OAuth refresh token (encrypted, but still a
-- credential to the user's Google Drive) and the sync lock. drive_month_sheets
-- holds the fingerprints that decide which months get rewritten. Nothing in the
-- browser needs either: the API reports the connection status itself. With RLS
-- enabled and no policy, the anon and authenticated roles see and change
-- nothing.
--
-- The API is unaffected: Prisma connects on DATABASE_URL as the owner role,
-- which bypasses RLS.
--
-- If you are here to "fix the inconsistency" with the other tables: don't.
ALTER TABLE "google_drive_connections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "drive_month_sheets" ENABLE ROW LEVEL SECURITY;

-- Belt and braces: even if someone later adds a permissive policy, the grants
-- still deny the client-facing roles.
REVOKE ALL ON "google_drive_connections" FROM authenticated;
REVOKE ALL ON "google_drive_connections" FROM anon;
REVOKE ALL ON "drive_month_sheets" FROM authenticated;
REVOKE ALL ON "drive_month_sheets" FROM anon;
