-- A purchase the user is only considering: the parcelas are generated exactly as
-- they are for a real purchase (status PLANNED), so the month view, allowance and
-- commitment reports answer "what happens if I buy this" without any special
-- casing. Confirming the purchase flips this flag back to false. This is a column
-- on an existing table whose row-level security already gates by user_id, so no
-- new RLS policy is needed.

-- AlterTable
ALTER TABLE "installment_purchases" ADD COLUMN "is_planned" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "installment_purchases_user_id_is_planned_idx" ON "installment_purchases"("user_id", "is_planned");
