-- CreateEnum
CREATE TYPE "FeedbackType" AS ENUM ('FEEDBACK', 'SUPPORT', 'BUG');

-- CreateTable
CREATE TABLE "feedback" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "type" "FeedbackType" NOT NULL,
    "message" TEXT NOT NULL,
    "page_url" VARCHAR(500),
    "app_version" VARCHAR(20),
    "user_agent" VARCHAR(500),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "feedback_user_id_created_at_idx" ON "feedback"("user_id", "created_at");

-- AddForeignKey
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ─── Row-Level Security ───────────────────────────────────
-- Mirror the project convention: enable RLS on every new table so Supabase
-- doesn't flag it as publicly readable via the anon key.
ALTER TABLE "feedback" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "feedback_select_own" ON "feedback"
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "feedback_insert_own" ON "feedback"
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "feedback_update_own" ON "feedback"
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "feedback_delete_own" ON "feedback"
  FOR DELETE USING (user_id = auth.uid());
