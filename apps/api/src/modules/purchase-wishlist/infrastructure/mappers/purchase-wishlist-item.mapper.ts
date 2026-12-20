import type { PurchaseWishlistItem as PrismaPurchaseWishlistItem } from "@arcula/database";
import { PurchaseWishlistItemEntity } from "../../domain/entities/purchase-wishlist-item.entity";

export const PurchaseWishlistItemMapper = {
  toDomain: (raw: PrismaPurchaseWishlistItem): PurchaseWishlistItemEntity => {
    return new PurchaseWishlistItemEntity({
      id: raw.id,
      userId: raw.userId,
      title: raw.title,
      description: raw.description,
      price: Number(raw.price),
      purchased: raw.purchased,
      purchasedAt: raw.purchasedAt,
      category: raw.category,
      tier: raw.tier,
      paymentMethod: raw.paymentMethod,
      installments: raw.installments,
      plannedDate: raw.plannedDate,
      position: raw.position,
      fundId: raw.fundId,
      transactionId: raw.transactionId,
      purchaseListId: raw.purchaseListId,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  },
};
