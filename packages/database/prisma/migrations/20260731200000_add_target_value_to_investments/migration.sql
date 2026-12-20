-- An optional goal for a position: the value the user wants it to reach. The
-- progress bar measures the marked current value (falling back to the cost
-- basis when the position isn't marked-to-market) against this target. Null
-- means "no goal set" — the position simply shows no progress bar. This is a
-- column on an existing table whose row-level security already gates by
-- user_id, so no new RLS policy is needed.

-- AlterTable
ALTER TABLE "investments" ADD COLUMN "target_value" DECIMAL(12,2);
