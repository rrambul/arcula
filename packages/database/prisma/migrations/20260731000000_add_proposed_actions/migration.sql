-- CreateEnum
CREATE TYPE "ProposedActionStatus" AS ENUM ('PENDING', 'EXECUTING', 'CONFIRMED', 'REJECTED', 'EXPIRED', 'FAILED');

-- CreateTable
CREATE TABLE "proposed_actions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "thread_id" UUID,
    "kind" VARCHAR(60) NOT NULL,
    "payload" JSONB NOT NULL,
    "preview" JSONB NOT NULL,
    "summary" VARCHAR(300) NOT NULL,
    "status" "ProposedActionStatus" NOT NULL DEFAULT 'PENDING',
    "result_id" UUID,
    "affected_count" INTEGER,
    "error" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "decided_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "proposed_actions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "proposed_actions_user_id_status_idx" ON "proposed_actions"("user_id", "status");

-- CreateIndex
CREATE INDEX "proposed_actions_thread_id_idx" ON "proposed_actions"("thread_id");

-- AddForeignKey
ALTER TABLE "proposed_actions" ADD CONSTRAINT "proposed_actions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposed_actions" ADD CONSTRAINT "proposed_actions_thread_id_fkey" FOREIGN KEY ("thread_id") REFERENCES "chat_threads"("id") ON DELETE SET NULL ON UPDATE CASCADE;
