-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('EXPENSE', 'RECEIVABLE');

-- CreateEnum
CREATE TYPE "TransactionStatus" AS ENUM ('PLANNED', 'PAID', 'RECEIVED', 'OVERDUE');

-- CreateEnum
CREATE TYPE "CategoryType" AS ENUM ('EXPENSE', 'RECEIVABLE');

-- CreateEnum
CREATE TYPE "InvestmentType" AS ENUM ('TREASURY', 'FIXED_INCOME', 'STOCKS', 'FUNDS', 'OTHER', 'FII', 'ETF', 'CRYPTO', 'POUPANCA', 'PREVIDENCIA', 'COE');

-- CreateEnum
CREATE TYPE "MovementType" AS ENUM ('APORTE', 'RESGATE', 'PROVENTO', 'MARCACAO');

-- CreateEnum
CREATE TYPE "Liquidity" AS ENUM ('DAILY', 'AT_MATURITY');

-- CreateEnum
CREATE TYPE "BenchmarkType" AS ENUM ('CDI', 'IPCA', 'PREFIXED', 'IBOV');

-- CreateEnum
CREATE TYPE "RecurrenceFrequency" AS ENUM ('MONTHLY', 'YEARLY');

-- CreateEnum
CREATE TYPE "BudgetGroupSource" AS ENUM ('CATEGORIES', 'INVESTMENTS', 'FUND_DEPOSITS');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'MEMBER');

-- CreateEnum
CREATE TYPE "SignupMode" AS ENUM ('INVITE_ONLY', 'OPEN');

-- CreateEnum
CREATE TYPE "ChatRole" AS ENUM ('USER', 'ASSISTANT');

-- CreateEnum
CREATE TYPE "AssistantMemoryKind" AS ENUM ('GOAL', 'PREFERENCE', 'FACT', 'CONSTRAINT');

-- CreateEnum
CREATE TYPE "ProposedActionStatus" AS ENUM ('PENDING', 'EXECUTING', 'CONFIRMED', 'REJECTED', 'EXPIRED', 'FAILED');

-- CreateEnum
CREATE TYPE "DriveConnectionStatus" AS ENUM ('ACTIVE', 'REVOKED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'MEMBER',
    "disabled_at" TIMESTAMP(3),
    "tokens_valid_after" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "family_id" UUID NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "user_agent" VARCHAR(500),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_reset_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invites" (
    "id" UUID NOT NULL,
    "email" VARCHAR(320),
    "token_hash" CHAR(64) NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'MEMBER',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "instance_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "signup_mode" "SignupMode" NOT NULL DEFAULT 'INVITE_ONLY',
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "instance_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profiles" (
    "id" UUID NOT NULL,
    "display_name" TEXT NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'BRL',
    "onboarded_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "budget_group_id" UUID,
    "name" VARCHAR(50) NOT NULL,
    "type" "CategoryType" NOT NULL,
    "icon" VARCHAR(50),
    "color" VARCHAR(7),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "budget_groups" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "icon" VARCHAR(50),
    "color" VARCHAR(7),
    "monthly_target" DECIMAL(12,2) NOT NULL,
    "income_pct" DECIMAL(5,2),
    "stretch_target" DECIMAL(12,2),
    "source_type" "BudgetGroupSource" NOT NULL DEFAULT 'CATEGORIES',
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "budget_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "budget_group_monthly_targets" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "budget_group_id" UUID NOT NULL,
    "month" VARCHAR(7) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "budget_group_monthly_targets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transactions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "credit_card_id" UUID,
    "installment_purchase_id" UUID,
    "installment_number" INTEGER,
    "recurring_group_id" UUID,
    "recurrence_frequency" "RecurrenceFrequency",
    "fund_id" UUID,
    "investment_id" UUID,
    "investment_movement_id" UUID,
    "fund_contribution_id" UUID,
    "title" VARCHAR(100) NOT NULL,
    "description" VARCHAR(500),
    "amount" DECIMAL(12,2) NOT NULL,
    "date" DATE NOT NULL,
    "type" "TransactionType" NOT NULL,
    "status" "TransactionStatus" NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_cards" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "brand" VARCHAR(30),
    "credit_limit" DECIMAL(12,2) NOT NULL,
    "closing_day" INTEGER NOT NULL,
    "due_day" INTEGER NOT NULL,
    "color" VARCHAR(7),
    "icon" VARCHAR(50),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "credit_cards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "installment_purchases" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "credit_card_id" UUID,
    "fund_id" UUID,
    "title" VARCHAR(100) NOT NULL,
    "description" VARCHAR(500),
    "total_amount" DECIMAL(12,2) NOT NULL,
    "num_installments" INTEGER NOT NULL,
    "first_installment_date" DATE NOT NULL,
    "is_planned" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "installment_purchases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "investments" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "parent_id" UUID,
    "name" VARCHAR(100) NOT NULL,
    "type" "InvestmentType" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "date" DATE NOT NULL,
    "is_planned" BOOLEAN NOT NULL DEFAULT false,
    "notes" VARCHAR(500),
    "current_value" DECIMAL(12,2),
    "value_updated_at" TIMESTAMP(3),
    "target_value" DECIMAL(12,2),
    "institution" VARCHAR(100),
    "maturity_date" DATE,
    "liquidity" "Liquidity",
    "quantity" DECIMAL(18,8),
    "unit_price" DECIMAL(18,8),
    "benchmark_type" "BenchmarkType",
    "benchmark_value" DECIMAL(7,4),
    "budget_group_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "investments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "investment_movements" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "investment_id" UUID NOT NULL,
    "type" "MovementType" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "date" DATE NOT NULL,
    "is_planned" BOOLEAN NOT NULL DEFAULT false,
    "notes" VARCHAR(500),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "investment_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "funds" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "parent_id" UUID,
    "name" VARCHAR(100) NOT NULL,
    "description" VARCHAR(500),
    "amount" DECIMAL(12,2) NOT NULL,
    "target_amount" DECIMAL(12,2),
    "deadline" DATE,
    "category_id" UUID,
    "budget_group_id" UUID,
    "date" DATE NOT NULL,
    "is_planned" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "funds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_wishlist" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "title" VARCHAR(100) NOT NULL,
    "description" VARCHAR(500),
    "price" DECIMAL(12,2) NOT NULL,
    "planned_date" DATE NOT NULL,
    "category" VARCHAR(20) NOT NULL DEFAULT 'SHORT_TERM',
    "tier" VARCHAR(20) NOT NULL DEFAULT 'ESSENTIAL',
    "payment_method" VARCHAR(20),
    "installments" INTEGER NOT NULL DEFAULT 1,
    "position" INTEGER NOT NULL DEFAULT 0,
    "purchased" BOOLEAN NOT NULL DEFAULT false,
    "purchased_at" TIMESTAMP(3),
    "fund_id" UUID,
    "transaction_id" UUID,
    "purchase_list_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "purchase_wishlist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_lists" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "notes" VARCHAR(500),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "purchase_lists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_list_items" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "list_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "unit_price" DECIMAL(12,2) NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "bought" BOOLEAN NOT NULL DEFAULT false,
    "store" VARCHAR(100),
    "link" VARCHAR(2000),
    "notes" VARCHAR(500),
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "purchase_list_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chat_threads" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "chat_threads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proposed_actions" (
    "id" UUID NOT NULL,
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

-- CreateTable
CREATE TABLE "chat_messages" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "thread_id" UUID NOT NULL,
    "role" "ChatRole" NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assistant_memories" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" "AssistantMemoryKind" NOT NULL,
    "content" VARCHAR(300) NOT NULL,
    "source_thread_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "assistant_memories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "google_drive_connections" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "google_email" VARCHAR(320) NOT NULL,
    "refresh_token" TEXT NOT NULL,
    "folder_id" VARCHAR(128),
    "auto_sync" BOOLEAN NOT NULL DEFAULT true,
    "locale" VARCHAR(5) NOT NULL DEFAULT 'pt-BR',
    "status" "DriveConnectionStatus" NOT NULL DEFAULT 'ACTIVE',
    "last_synced_at" TIMESTAMP(3),
    "last_error" VARCHAR(300),
    "sync_locked_until" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "google_drive_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "drive_month_sheets" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "connection_id" UUID NOT NULL,
    "month" VARCHAR(7) NOT NULL,
    "spreadsheet_id" VARCHAR(128) NOT NULL,
    "fingerprint" VARCHAR(64) NOT NULL,
    "synced_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "drive_month_sheets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");

-- CreateIndex
CREATE INDEX "refresh_tokens_family_id_idx" ON "refresh_tokens"("family_id");

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_token_hash_key" ON "password_reset_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "password_reset_tokens_user_id_idx" ON "password_reset_tokens"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "invites_token_hash_key" ON "invites"("token_hash");

-- CreateIndex
CREATE INDEX "invites_created_by_id_idx" ON "invites"("created_by_id");

-- CreateIndex
CREATE INDEX "categories_user_id_type_idx" ON "categories"("user_id", "type");

-- CreateIndex
CREATE INDEX "categories_budget_group_id_idx" ON "categories"("budget_group_id");

-- CreateIndex
CREATE INDEX "budget_groups_user_id_idx" ON "budget_groups"("user_id");

-- CreateIndex
CREATE INDEX "budget_group_monthly_targets_user_id_idx" ON "budget_group_monthly_targets"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "budget_group_monthly_targets_budget_group_id_month_key" ON "budget_group_monthly_targets"("budget_group_id", "month");

-- CreateIndex
CREATE INDEX "transactions_user_id_date_idx" ON "transactions"("user_id", "date");

-- CreateIndex
CREATE INDEX "transactions_user_id_type_date_idx" ON "transactions"("user_id", "type", "date");

-- CreateIndex
CREATE INDEX "transactions_user_id_status_idx" ON "transactions"("user_id", "status");

-- CreateIndex
CREATE INDEX "transactions_user_id_category_id_idx" ON "transactions"("user_id", "category_id");

-- CreateIndex
CREATE INDEX "transactions_credit_card_id_idx" ON "transactions"("credit_card_id");

-- CreateIndex
CREATE INDEX "transactions_installment_purchase_id_idx" ON "transactions"("installment_purchase_id");

-- CreateIndex
CREATE INDEX "transactions_recurring_group_id_idx" ON "transactions"("recurring_group_id");

-- CreateIndex
CREATE INDEX "transactions_fund_id_idx" ON "transactions"("fund_id");

-- CreateIndex
CREATE INDEX "transactions_investment_id_idx" ON "transactions"("investment_id");

-- CreateIndex
CREATE INDEX "transactions_investment_movement_id_idx" ON "transactions"("investment_movement_id");

-- CreateIndex
CREATE INDEX "transactions_fund_contribution_id_idx" ON "transactions"("fund_contribution_id");

-- CreateIndex
CREATE INDEX "credit_cards_user_id_idx" ON "credit_cards"("user_id");

-- CreateIndex
CREATE INDEX "installment_purchases_user_id_idx" ON "installment_purchases"("user_id");

-- CreateIndex
CREATE INDEX "installment_purchases_user_id_is_planned_idx" ON "installment_purchases"("user_id", "is_planned");

-- CreateIndex
CREATE INDEX "installment_purchases_fund_id_idx" ON "installment_purchases"("fund_id");

-- CreateIndex
CREATE INDEX "investments_user_id_date_idx" ON "investments"("user_id", "date");

-- CreateIndex
CREATE INDEX "investments_user_id_is_planned_idx" ON "investments"("user_id", "is_planned");

-- CreateIndex
CREATE INDEX "investments_user_id_parent_id_idx" ON "investments"("user_id", "parent_id");

-- CreateIndex
CREATE INDEX "investments_parent_id_idx" ON "investments"("parent_id");

-- CreateIndex
CREATE INDEX "investments_budget_group_id_idx" ON "investments"("budget_group_id");

-- CreateIndex
CREATE INDEX "investment_movements_user_id_idx" ON "investment_movements"("user_id");

-- CreateIndex
CREATE INDEX "investment_movements_investment_id_date_idx" ON "investment_movements"("investment_id", "date");

-- CreateIndex
CREATE INDEX "funds_user_id_date_idx" ON "funds"("user_id", "date");

-- CreateIndex
CREATE INDEX "funds_user_id_is_planned_idx" ON "funds"("user_id", "is_planned");

-- CreateIndex
CREATE INDEX "funds_user_id_parent_id_idx" ON "funds"("user_id", "parent_id");

-- CreateIndex
CREATE INDEX "funds_parent_id_idx" ON "funds"("parent_id");

-- CreateIndex
CREATE INDEX "funds_category_id_idx" ON "funds"("category_id");

-- CreateIndex
CREATE INDEX "funds_budget_group_id_idx" ON "funds"("budget_group_id");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_wishlist_purchase_list_id_key" ON "purchase_wishlist"("purchase_list_id");

-- CreateIndex
CREATE INDEX "purchase_wishlist_user_id_planned_date_idx" ON "purchase_wishlist"("user_id", "planned_date");

-- CreateIndex
CREATE INDEX "purchase_wishlist_user_id_position_idx" ON "purchase_wishlist"("user_id", "position");

-- CreateIndex
CREATE INDEX "purchase_wishlist_fund_id_idx" ON "purchase_wishlist"("fund_id");

-- CreateIndex
CREATE INDEX "purchase_wishlist_transaction_id_idx" ON "purchase_wishlist"("transaction_id");

-- CreateIndex
CREATE INDEX "purchase_lists_user_id_idx" ON "purchase_lists"("user_id");

-- CreateIndex
CREATE INDEX "purchase_list_items_list_id_position_idx" ON "purchase_list_items"("list_id", "position");

-- CreateIndex
CREATE INDEX "purchase_list_items_user_id_idx" ON "purchase_list_items"("user_id");

-- CreateIndex
CREATE INDEX "chat_threads_user_id_updated_at_idx" ON "chat_threads"("user_id", "updated_at");

-- CreateIndex
CREATE INDEX "proposed_actions_user_id_status_idx" ON "proposed_actions"("user_id", "status");

-- CreateIndex
CREATE INDEX "proposed_actions_thread_id_idx" ON "proposed_actions"("thread_id");

-- CreateIndex
CREATE INDEX "chat_messages_thread_id_created_at_idx" ON "chat_messages"("thread_id", "created_at");

-- CreateIndex
CREATE INDEX "chat_messages_user_id_idx" ON "chat_messages"("user_id");

-- CreateIndex
CREATE INDEX "assistant_memories_user_id_created_at_idx" ON "assistant_memories"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "google_drive_connections_user_id_key" ON "google_drive_connections"("user_id");

-- CreateIndex
CREATE INDEX "google_drive_connections_auto_sync_status_idx" ON "google_drive_connections"("auto_sync", "status");

-- CreateIndex
CREATE INDEX "drive_month_sheets_connection_id_idx" ON "drive_month_sheets"("connection_id");

-- CreateIndex
CREATE UNIQUE INDEX "drive_month_sheets_user_id_month_key" ON "drive_month_sheets"("user_id", "month");

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invites" ADD CONSTRAINT "invites_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_budget_group_id_fkey" FOREIGN KEY ("budget_group_id") REFERENCES "budget_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_groups" ADD CONSTRAINT "budget_groups_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_group_monthly_targets" ADD CONSTRAINT "budget_group_monthly_targets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_group_monthly_targets" ADD CONSTRAINT "budget_group_monthly_targets_budget_group_id_fkey" FOREIGN KEY ("budget_group_id") REFERENCES "budget_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_credit_card_id_fkey" FOREIGN KEY ("credit_card_id") REFERENCES "credit_cards"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_installment_purchase_id_fkey" FOREIGN KEY ("installment_purchase_id") REFERENCES "installment_purchases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_fund_id_fkey" FOREIGN KEY ("fund_id") REFERENCES "funds"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_investment_id_fkey" FOREIGN KEY ("investment_id") REFERENCES "investments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_investment_movement_id_fkey" FOREIGN KEY ("investment_movement_id") REFERENCES "investment_movements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_fund_contribution_id_fkey" FOREIGN KEY ("fund_contribution_id") REFERENCES "funds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_cards" ADD CONSTRAINT "credit_cards_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "installment_purchases" ADD CONSTRAINT "installment_purchases_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "installment_purchases" ADD CONSTRAINT "installment_purchases_credit_card_id_fkey" FOREIGN KEY ("credit_card_id") REFERENCES "credit_cards"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "installment_purchases" ADD CONSTRAINT "installment_purchases_fund_id_fkey" FOREIGN KEY ("fund_id") REFERENCES "funds"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "investments" ADD CONSTRAINT "investments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "investments" ADD CONSTRAINT "investments_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "investments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "investments" ADD CONSTRAINT "investments_budget_group_id_fkey" FOREIGN KEY ("budget_group_id") REFERENCES "budget_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "investment_movements" ADD CONSTRAINT "investment_movements_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "investment_movements" ADD CONSTRAINT "investment_movements_investment_id_fkey" FOREIGN KEY ("investment_id") REFERENCES "investments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "funds" ADD CONSTRAINT "funds_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "funds" ADD CONSTRAINT "funds_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "funds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "funds" ADD CONSTRAINT "funds_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "funds" ADD CONSTRAINT "funds_budget_group_id_fkey" FOREIGN KEY ("budget_group_id") REFERENCES "budget_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_wishlist" ADD CONSTRAINT "purchase_wishlist_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_wishlist" ADD CONSTRAINT "purchase_wishlist_fund_id_fkey" FOREIGN KEY ("fund_id") REFERENCES "funds"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_wishlist" ADD CONSTRAINT "purchase_wishlist_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_wishlist" ADD CONSTRAINT "purchase_wishlist_purchase_list_id_fkey" FOREIGN KEY ("purchase_list_id") REFERENCES "purchase_lists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_lists" ADD CONSTRAINT "purchase_lists_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_list_items" ADD CONSTRAINT "purchase_list_items_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_list_items" ADD CONSTRAINT "purchase_list_items_list_id_fkey" FOREIGN KEY ("list_id") REFERENCES "purchase_lists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_threads" ADD CONSTRAINT "chat_threads_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposed_actions" ADD CONSTRAINT "proposed_actions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposed_actions" ADD CONSTRAINT "proposed_actions_thread_id_fkey" FOREIGN KEY ("thread_id") REFERENCES "chat_threads"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_thread_id_fkey" FOREIGN KEY ("thread_id") REFERENCES "chat_threads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assistant_memories" ADD CONSTRAINT "assistant_memories_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "google_drive_connections" ADD CONSTRAINT "google_drive_connections_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drive_month_sheets" ADD CONSTRAINT "drive_month_sheets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drive_month_sheets" ADD CONSTRAINT "drive_month_sheets_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "google_drive_connections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

