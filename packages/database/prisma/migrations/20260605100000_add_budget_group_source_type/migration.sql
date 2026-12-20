-- CreateEnum
CREATE TYPE "BudgetGroupSource" AS ENUM ('CATEGORIES', 'INVESTMENTS', 'FUND_DEPOSITS');

-- AlterTable
ALTER TABLE "budget_groups" ADD COLUMN "source_type" "BudgetGroupSource" NOT NULL DEFAULT 'CATEGORIES';
