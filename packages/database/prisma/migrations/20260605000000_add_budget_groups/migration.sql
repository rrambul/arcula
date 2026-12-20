-- CreateTable
CREATE TABLE "budget_groups" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "icon" VARCHAR(50),
    "color" VARCHAR(7),
    "monthly_target" DECIMAL(12,2) NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "budget_groups_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "categories" ADD COLUMN "budget_group_id" UUID;

-- CreateIndex
CREATE INDEX "budget_groups_user_id_idx" ON "budget_groups"("user_id");

-- CreateIndex
CREATE INDEX "categories_budget_group_id_idx" ON "categories"("budget_group_id");

-- AddForeignKey
ALTER TABLE "budget_groups" ADD CONSTRAINT "budget_groups_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_budget_group_id_fkey" FOREIGN KEY ("budget_group_id") REFERENCES "budget_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;
