-- Link a wishlist item to the transaction that represents it, so a planned
-- purchase is counted once (as a transaction) instead of being double-counted
-- as both a wishlist item and a planned transaction. The link is optional —
-- unscheduled items leave transaction_id NULL. Column on an existing table
-- whose RLS already gates by user_id, so no new policy is needed.

-- AlterTable
ALTER TABLE "purchase_wishlist" ADD COLUMN "transaction_id" UUID;

-- CreateIndex
CREATE INDEX "purchase_wishlist_transaction_id_idx" ON "purchase_wishlist"("transaction_id");

-- AddForeignKey
ALTER TABLE "purchase_wishlist" ADD CONSTRAINT "purchase_wishlist_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
