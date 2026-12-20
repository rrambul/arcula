-- Brings the database in line with schema.prisma, which CI now checks after
-- `migrate deploy`.
--
-- funds: the schema declares one (user_id, date) index; the migrations had
-- created two single-column ones, so the summary's per-user month filter had
-- no composite index.
--
-- id defaults: these tables were created by hand-written migrations with a
-- gen_random_uuid() default, while the schema has Prisma generate the id, as
-- every other table does. Nothing inserts without an id, so the defaults are
-- unused.

-- DropIndex
DROP INDEX "funds_date_idx";

-- DropIndex
DROP INDEX "funds_user_id_idx";

-- AlterTable
ALTER TABLE "assistant_memories" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "budget_group_monthly_targets" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "budget_groups" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "chat_messages" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "chat_threads" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "feedback" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "investment_movements" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "proposed_actions" ALTER COLUMN "id" DROP DEFAULT;

-- CreateIndex
CREATE INDEX "funds_user_id_date_idx" ON "funds"("user_id", "date");

