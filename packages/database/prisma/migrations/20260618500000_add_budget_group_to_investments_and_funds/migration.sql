-- Assign specific investments (positions) and goals (funds) to a budget so the
-- budget tracks the monthly contributions made into them. These are columns on
-- existing tables — their row-level security already gates by user_id, so no new
-- RLS policies are required.

-- AlterTable
ALTER TABLE "investments" ADD COLUMN "budget_group_id" UUID;
ALTER TABLE "funds" ADD COLUMN "budget_group_id" UUID;

-- CreateIndex
CREATE INDEX "investments_budget_group_id_idx" ON "investments"("budget_group_id");
CREATE INDEX "funds_budget_group_id_idx" ON "funds"("budget_group_id");

-- AddForeignKey
ALTER TABLE "investments" ADD CONSTRAINT "investments_budget_group_id_fkey" FOREIGN KEY ("budget_group_id") REFERENCES "budget_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "funds" ADD CONSTRAINT "funds_budget_group_id_fkey" FOREIGN KEY ("budget_group_id") REFERENCES "budget_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;
