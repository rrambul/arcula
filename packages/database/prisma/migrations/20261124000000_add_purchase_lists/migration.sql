-- AlterTable
ALTER TABLE "purchase_wishlist" ADD COLUMN     "purchase_list_id" UUID;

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

-- CreateIndex
CREATE INDEX "purchase_lists_user_id_idx" ON "purchase_lists"("user_id");

-- CreateIndex
CREATE INDEX "purchase_list_items_list_id_position_idx" ON "purchase_list_items"("list_id", "position");

-- CreateIndex
CREATE INDEX "purchase_list_items_user_id_idx" ON "purchase_list_items"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_wishlist_purchase_list_id_key" ON "purchase_wishlist"("purchase_list_id");

-- AddForeignKey
ALTER TABLE "purchase_wishlist" ADD CONSTRAINT "purchase_wishlist_purchase_list_id_fkey" FOREIGN KEY ("purchase_list_id") REFERENCES "purchase_lists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_lists" ADD CONSTRAINT "purchase_lists_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_list_items" ADD CONSTRAINT "purchase_list_items_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_list_items" ADD CONSTRAINT "purchase_list_items_list_id_fkey" FOREIGN KEY ("list_id") REFERENCES "purchase_lists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

