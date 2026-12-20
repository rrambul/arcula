-- Investing and saving into a goal used to live outside the month: an
-- investment, an aporte or a cofrinho deposit changed the portfolio and the
-- goal but never the balance, so the user had to record the same money twice
-- to see it leave. Each of those now creates one linked transaction, the way a
-- parcela does for an installment purchase. The link lives on the transaction
-- (Cascade from the owning row), so deleting the investment, the movement or
-- the deposit takes its transaction with it.
--
-- These are columns on an existing table whose row-level security already
-- gates by user_id, so no new RLS policy is needed. Nothing is backfilled:
-- rewriting past months' balances for every existing user is a decision, not
-- a migration.

-- AlterTable
ALTER TABLE "transactions"
  ADD COLUMN "investment_id" UUID,
  ADD COLUMN "investment_movement_id" UUID,
  ADD COLUMN "fund_contribution_id" UUID;

-- CreateIndex
CREATE INDEX "transactions_investment_id_idx" ON "transactions"("investment_id");
CREATE INDEX "transactions_investment_movement_id_idx" ON "transactions"("investment_movement_id");
CREATE INDEX "transactions_fund_contribution_id_idx" ON "transactions"("fund_contribution_id");

-- AddForeignKey
ALTER TABLE "transactions"
  ADD CONSTRAINT "transactions_investment_id_fkey"
  FOREIGN KEY ("investment_id") REFERENCES "investments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "transactions"
  ADD CONSTRAINT "transactions_investment_movement_id_fkey"
  FOREIGN KEY ("investment_movement_id") REFERENCES "investment_movements"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "transactions"
  ADD CONSTRAINT "transactions_fund_contribution_id_fkey"
  FOREIGN KEY ("fund_contribution_id") REFERENCES "funds"("id") ON DELETE CASCADE ON UPDATE CASCADE;
