-- Phase 1.2 — typed movements ledger. Promote child-investment "contributions"
-- into a first-class InvestmentMovement table (APORTE today; RESGATE unlocks
-- withdrawals, PROVENTO/MARCACAO reserved for later phases). New table → own RLS.

-- CreateEnum
CREATE TYPE "MovementType" AS ENUM ('APORTE', 'RESGATE', 'PROVENTO', 'MARCACAO');

-- CreateTable
CREATE TABLE "investment_movements" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "investment_id" UUID NOT NULL,
    "type" "MovementType" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "date" DATE NOT NULL,
    "is_planned" BOOLEAN NOT NULL DEFAULT false,
    "notes" VARCHAR(500),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "investment_movements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "investment_movements_user_id_idx" ON "investment_movements"("user_id");
CREATE INDEX "investment_movements_investment_id_date_idx" ON "investment_movements"("investment_id", "date");

-- AddForeignKey
ALTER TABLE "investment_movements" ADD CONSTRAINT "investment_movements_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "investment_movements" ADD CONSTRAINT "investment_movements_investment_id_fkey" FOREIGN KEY ("investment_id") REFERENCES "investments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: existing child "contributions" become APORTE movements on their parent.
INSERT INTO "investment_movements" ("id", "user_id", "investment_id", "type", "amount", "date", "is_planned", "notes", "created_at", "updated_at")
SELECT "id", "user_id", "parent_id", 'APORTE', "amount", "date", "is_planned", "notes", "created_at", "updated_at"
FROM "investments"
WHERE "parent_id" IS NOT NULL;

-- Remove the now-migrated child rows; remaining investments are all positions.
DELETE FROM "investments" WHERE "parent_id" IS NOT NULL;

-- ─── Row-Level Security ───────────────────────────────────
ALTER TABLE "investment_movements" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "investment_movements_select_own" ON "investment_movements"
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "investment_movements_insert_own" ON "investment_movements"
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "investment_movements_update_own" ON "investment_movements"
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "investment_movements_delete_own" ON "investment_movements"
  FOR DELETE USING (user_id = auth.uid());
