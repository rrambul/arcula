-- AlterTable
ALTER TABLE "transactions" ADD COLUMN "recurring_group_id" UUID;

-- CreateIndex
CREATE INDEX "transactions_recurring_group_id_idx" ON "transactions"("recurring_group_id");
