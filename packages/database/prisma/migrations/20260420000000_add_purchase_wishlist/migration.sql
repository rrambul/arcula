-- CreateTable
CREATE TABLE "purchase_wishlist" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "title" VARCHAR(100) NOT NULL,
    "description" VARCHAR(500),
    "price" DECIMAL(12,2) NOT NULL,
    "planned_date" DATE NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "purchase_wishlist_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "purchase_wishlist_user_id_planned_date_idx" ON "purchase_wishlist"("user_id", "planned_date");

-- AddForeignKey
ALTER TABLE "purchase_wishlist" ADD CONSTRAINT "purchase_wishlist_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
