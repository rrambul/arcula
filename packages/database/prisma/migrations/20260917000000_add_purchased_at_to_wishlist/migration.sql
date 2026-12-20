-- "Purchased on" rendered updated_at, which any later write overwrites: one
-- drag-and-drop reorder rewrites every row's position and re-dates every past
-- purchase to that day. Stamp the moment the item is marked purchased instead,
-- and clear it when the mark is undone. This is a column on an existing table
-- whose row-level security already gates by user_id, so no new RLS policy is
-- needed.

-- AlterTable
ALTER TABLE "purchase_wishlist" ADD COLUMN "purchased_at" TIMESTAMP(3);

-- Backfill only where a real date exists: an item scheduled as a transaction
-- knows the day it was bought. Everything else stays NULL rather than inheriting
-- the updated_at that caused the bug — the UI leaves the line out when the date
-- is genuinely unknown.
UPDATE "purchase_wishlist" AS w
SET "purchased_at" = t."date"
FROM "transactions" AS t
WHERE t."id" = w."transaction_id" AND w."purchased" = true;
