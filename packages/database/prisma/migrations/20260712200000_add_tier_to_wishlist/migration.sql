-- Classify wishlist items by spending tier: ESSENTIAL, QUALITY_OF_LIFE, or
-- LUXURY. This is independent of the existing `category` column (which stores
-- the SHORT_TERM/LONG_TERM horizon). Existing rows default to ESSENTIAL. This
-- is a column on an existing table whose row-level security already gates by
-- user_id, so no new RLS policy is needed.

-- AlterTable
ALTER TABLE "purchase_wishlist" ADD COLUMN "tier" VARCHAR(20) NOT NULL DEFAULT 'ESSENTIAL';
