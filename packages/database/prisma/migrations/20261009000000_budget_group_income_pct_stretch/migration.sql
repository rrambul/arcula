-- An INVESTMENTS budget group can define its monthly target as a share of the
-- month's expected income ("Compromisso mensal — 20% da renda") instead of a
-- fixed amount, and carry a second, optional "stretch" amount ("Meta estendida")
-- it would like to invest on top when the month has slack. Both are nullable:
-- null income_pct means the standing monthly_target applies, null stretch_target
-- means no stretch. Both are stored as null on non-INVESTMENTS groups. These are
-- columns on an existing table whose row-level security already gates by
-- user_id, so no new RLS policy is needed.

-- AlterTable
ALTER TABLE "budget_groups" ADD COLUMN "income_pct" DECIMAL(5,2);
ALTER TABLE "budget_groups" ADD COLUMN "stretch_target" DECIMAL(12,2);
