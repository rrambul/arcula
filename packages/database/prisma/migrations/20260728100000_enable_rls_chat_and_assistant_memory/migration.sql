-- Enable Row-Level Security on the assistant's chat + memory tables.
-- Without RLS Supabase exposes them via PostgREST/anon key.
ALTER TABLE "chat_threads" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "chat_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "assistant_memories" ENABLE ROW LEVEL SECURITY;

-- ─── chat_threads ─────────────────────────────────────────
CREATE POLICY "chat_threads_select_own" ON "chat_threads"
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "chat_threads_insert_own" ON "chat_threads"
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "chat_threads_update_own" ON "chat_threads"
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "chat_threads_delete_own" ON "chat_threads"
  FOR DELETE USING (user_id = auth.uid());

-- ─── chat_messages ────────────────────────────────────────
CREATE POLICY "chat_messages_select_own" ON "chat_messages"
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "chat_messages_insert_own" ON "chat_messages"
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "chat_messages_update_own" ON "chat_messages"
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "chat_messages_delete_own" ON "chat_messages"
  FOR DELETE USING (user_id = auth.uid());

-- ─── assistant_memories ───────────────────────────────────
CREATE POLICY "assistant_memories_select_own" ON "assistant_memories"
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "assistant_memories_insert_own" ON "assistant_memories"
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "assistant_memories_update_own" ON "assistant_memories"
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "assistant_memories_delete_own" ON "assistant_memories"
  FOR DELETE USING (user_id = auth.uid());
