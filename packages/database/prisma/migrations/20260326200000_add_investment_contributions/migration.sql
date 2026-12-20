-- AlterTable
ALTER TABLE "investments" ADD COLUMN "parent_id" UUID;

-- CreateIndex
CREATE INDEX "investments_parent_id_idx" ON "investments"("parent_id");

-- AddForeignKey
ALTER TABLE "investments" ADD CONSTRAINT "investments_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "investments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
