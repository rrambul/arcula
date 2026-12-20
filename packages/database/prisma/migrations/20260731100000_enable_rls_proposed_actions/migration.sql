-- Row-Level Security for proposed_actions.
--
-- DELIBERATELY NOT THE USUAL FOUR-POLICY PATTERN. Every other table in this
-- schema grants the authenticated role select/insert/update/delete on its own
-- rows, because there the row IS the user's data and PostgREST access is
-- equivalent to what the REST API already allows.
--
-- A row here is not data, it is a CAPABILITY: a queued database write that the
-- API will execute verbatim once the user confirms it by id. The whole security
-- model is that `payload` cannot be influenced by the client. Granting INSERT or
-- UPDATE to the authenticated role would hand the browser (which holds the anon
-- key and a `role: authenticated` JWT) a supported side door to rewrite the
-- payload, reset `status` back to PENDING to replay a confirmed write, or push
-- `expires_at` into the future — bypassing the propose-time Zod validation,
-- the ownership resolution and the per-user cap entirely.
--
-- The API is unaffected: Prisma connects on DATABASE_URL as the owner role,
-- which bypasses RLS (that is also why the other tables' insert policies do not
-- block API writes today).
--
-- If you are here to "fix the inconsistency" with the other tables: don't.
ALTER TABLE "proposed_actions" ENABLE ROW LEVEL SECURITY;

-- Read-only for the end user, so the UI could list its own pending actions.
CREATE POLICY "proposed_actions_select_own" ON "proposed_actions"
  FOR SELECT USING (user_id = auth.uid());

-- Belt and braces: even if someone later adds a permissive FOR ALL policy,
-- the grants still deny writes to the client-facing roles.
REVOKE INSERT, UPDATE, DELETE ON "proposed_actions" FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON "proposed_actions" FROM anon;
