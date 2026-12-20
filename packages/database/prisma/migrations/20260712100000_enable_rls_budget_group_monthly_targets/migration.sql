-- Enable Row-Level Security on budget_group_monthly_targets table
-- Without RLS Supabase exposes the table via PostgREST/anon key.
ALTER TABLE "budget_group_monthly_targets" ENABLE ROW LEVEL SECURITY;

-- ─── Policies ─────────────────────────────────────────────
CREATE POLICY "budget_group_monthly_targets_select_own" ON "budget_group_monthly_targets"
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "budget_group_monthly_targets_insert_own" ON "budget_group_monthly_targets"
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "budget_group_monthly_targets_update_own" ON "budget_group_monthly_targets"
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "budget_group_monthly_targets_delete_own" ON "budget_group_monthly_targets"
  FOR DELETE USING (user_id = auth.uid());
