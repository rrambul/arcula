-- Row-Level Security for the purchase list tables: each user sees and changes only their own rows.

ALTER TABLE "purchase_lists" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "purchase_lists_select_own" ON "purchase_lists"
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "purchase_lists_insert_own" ON "purchase_lists"
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "purchase_lists_update_own" ON "purchase_lists"
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "purchase_lists_delete_own" ON "purchase_lists"
  FOR DELETE USING (user_id = auth.uid());

ALTER TABLE "purchase_list_items" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "purchase_list_items_select_own" ON "purchase_list_items"
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "purchase_list_items_insert_own" ON "purchase_list_items"
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "purchase_list_items_update_own" ON "purchase_list_items"
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "purchase_list_items_delete_own" ON "purchase_list_items"
  FOR DELETE USING (user_id = auth.uid());
