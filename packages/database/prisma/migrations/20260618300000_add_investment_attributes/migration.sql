-- Phase 1.4 — richer position attributes: issuer/broker, maturity (vencimento),
-- liquidity, and quantity + unit price (preço médio for variable income).
CREATE TYPE "Liquidity" AS ENUM ('DAILY', 'AT_MATURITY');

ALTER TABLE "investments" ADD COLUMN "institution" VARCHAR(100);
ALTER TABLE "investments" ADD COLUMN "maturity_date" DATE;
ALTER TABLE "investments" ADD COLUMN "liquidity" "Liquidity";
ALTER TABLE "investments" ADD COLUMN "quantity" DECIMAL(18,8);
ALTER TABLE "investments" ADD COLUMN "unit_price" DECIMAL(18,8);
