-- Phase 1.5 — benchmark binding: declare each asset's index contract so yield
-- isn't assumed to be 100% CDI. CDI → % of CDI, IPCA → spread, PREFIXED → fixed
-- rate, IBOV → compare-to-index. The numeric parameter lives in benchmark_value.
CREATE TYPE "BenchmarkType" AS ENUM ('CDI', 'IPCA', 'PREFIXED', 'IBOV');

ALTER TABLE "investments" ADD COLUMN "benchmark_type" "BenchmarkType";
ALTER TABLE "investments" ADD COLUMN "benchmark_value" DECIMAL(7,4);
