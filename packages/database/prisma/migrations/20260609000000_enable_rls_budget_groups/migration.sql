-- Enable Row-Level Security on budget_groups table
-- This table was added without RLS, exposing it via Supabase PostgREST/anon key
ALTER TABLE "budget_groups" ENABLE ROW LEVEL SECURITY;

-- ─── Policies ─────────────────────────────────────────────
CREATE POLICY "budget_groups_select_own" ON "budget_groups"
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "budget_groups_insert_own" ON "budget_groups"
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "budget_groups_update_own" ON "budget_groups"
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "budget_groups_delete_own" ON "budget_groups"
  FOR DELETE USING (user_id = auth.uid());
