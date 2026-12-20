-- Optionally link a wishlist item to a goal (fund), so the item it represents
-- can be tied to the savings goal funding it. The link is not required — most
-- items will leave fund_id NULL. This is a column on an existing table whose
-- row-level security already gates by user_id, so no new RLS policy is needed.

-- AlterTable
ALTER TABLE "purchase_wishlist" ADD COLUMN "fund_id" UUID;

-- CreateIndex
CREATE INDEX "purchase_wishlist_fund_id_idx" ON "purchase_wishlist"("fund_id");

-- AddForeignKey
ALTER TABLE "purchase_wishlist" ADD CONSTRAINT "purchase_wishlist_fund_id_fkey" FOREIGN KEY ("fund_id") REFERENCES "funds"("id") ON DELETE SET NULL ON UPDATE CASCADE;
