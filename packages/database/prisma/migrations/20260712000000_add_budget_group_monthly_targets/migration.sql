-- CreateTable
CREATE TABLE "budget_group_monthly_targets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "budget_group_id" UUID NOT NULL,
    "month" VARCHAR(7) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "budget_group_monthly_targets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "budget_group_monthly_targets_budget_group_id_month_key" ON "budget_group_monthly_targets"("budget_group_id", "month");

-- CreateIndex
CREATE INDEX "budget_group_monthly_targets_user_id_idx" ON "budget_group_monthly_targets"("user_id");

-- AddForeignKey
ALTER TABLE "budget_group_monthly_targets" ADD CONSTRAINT "budget_group_monthly_targets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_group_monthly_targets" ADD CONSTRAINT "budget_group_monthly_targets_budget_group_id_fkey" FOREIGN KEY ("budget_group_id") REFERENCES "budget_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;
