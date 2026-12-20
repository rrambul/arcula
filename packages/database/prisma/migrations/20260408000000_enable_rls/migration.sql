-- Enable Row-Level Security on all public tables
-- This prevents unauthorized access via Supabase anon key / PostgREST

-- ─── Enable RLS ─────────────────────────────────────────
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "transactions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "credit_cards" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "installment_purchases" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "investments" ENABLE ROW LEVEL SECURITY;

-- ─── Profiles ───────────────────────────────────────────
-- Profile.id = Supabase auth user UUID
CREATE POLICY "profiles_select_own" ON "profiles"
  FOR SELECT USING (id = auth.uid());

CREATE POLICY "profiles_insert_own" ON "profiles"
  FOR INSERT WITH CHECK (id = auth.uid());

CREATE POLICY "profiles_update_own" ON "profiles"
  FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

CREATE POLICY "profiles_delete_own" ON "profiles"
  FOR DELETE USING (id = auth.uid());

-- ─── Categories ─────────────────────────────────────────
CREATE POLICY "categories_select_own" ON "categories"
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "categories_insert_own" ON "categories"
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "categories_update_own" ON "categories"
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "categories_delete_own" ON "categories"
  FOR DELETE USING (user_id = auth.uid());

-- ─── Transactions ───────────────────────────────────────
CREATE POLICY "transactions_select_own" ON "transactions"
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "transactions_insert_own" ON "transactions"
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "transactions_update_own" ON "transactions"
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "transactions_delete_own" ON "transactions"
  FOR DELETE USING (user_id = auth.uid());

-- ─── Credit Cards ───────────────────────────────────────
CREATE POLICY "credit_cards_select_own" ON "credit_cards"
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "credit_cards_insert_own" ON "credit_cards"
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "credit_cards_update_own" ON "credit_cards"
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "credit_cards_delete_own" ON "credit_cards"
  FOR DELETE USING (user_id = auth.uid());

-- ─── Installment Purchases ──────────────────────────────
CREATE POLICY "installment_purchases_select_own" ON "installment_purchases"
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "installment_purchases_insert_own" ON "installment_purchases"
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "installment_purchases_update_own" ON "installment_purchases"
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "installment_purchases_delete_own" ON "installment_purchases"
  FOR DELETE USING (user_id = auth.uid());

-- ─── Investments ────────────────────────────────────────
CREATE POLICY "investments_select_own" ON "investments"
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "investments_insert_own" ON "investments"
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "investments_update_own" ON "investments"
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "investments_delete_own" ON "investments"
  FOR DELETE USING (user_id = auth.uid());
