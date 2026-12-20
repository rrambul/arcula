-- Phase 1.1 — mark-to-market: record a position's current value alongside its
-- cost basis so realized return can be measured (not just projected at CDI).
-- Additive, nullable columns on an existing RLS-enabled table — no RLS change.
-- AlterTable
ALTER TABLE "investments" ADD COLUMN "current_value" DECIMAL(12,2);
ALTER TABLE "investments" ADD COLUMN "value_updated_at" TIMESTAMP(3);
