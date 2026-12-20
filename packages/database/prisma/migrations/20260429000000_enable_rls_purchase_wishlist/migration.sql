-- Enable Row-Level Security on purchase_wishlist table
-- This table was added without RLS, exposing it via Supabase PostgREST/anon key
ALTER TABLE "purchase_wishlist" ENABLE ROW LEVEL SECURITY;

-- ─── Policies ─────────────────────────────────────────────
CREATE POLICY "purchase_wishlist_select_own" ON "purchase_wishlist"
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "purchase_wishlist_insert_own" ON "purchase_wishlist"
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "purchase_wishlist_update_own" ON "purchase_wishlist"
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "purchase_wishlist_delete_own" ON "purchase_wishlist"
  FOR DELETE USING (user_id = auth.uid());
