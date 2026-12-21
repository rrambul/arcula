import type { PurchaseWishlistItem, WishlistPaymentMethod } from "@arcula/shared-types";
import type { PurchaseWishlistItemEntity } from "../entities/purchase-wishlist-item.entity";

/** The "Term" axis of an item (the UI calls it a term; the code calls it a category). */
export type WishlistTerm = PurchaseWishlistItem["category"];
/** Essentials / quality of life / luxury (the UI's "Category"). */
export type WishlistTier = PurchaseWishlistItem["tier"];

export const PURCHASE_WISHLIST_REPOSITORY = Symbol("IPurchaseWishlistRepository");

export interface IPurchaseWishlistRepository {
  findAllByUserId(userId: string): Promise<PurchaseWishlistItemEntity[]>;
  findByIdAndUserId(id: string, userId: string): Promise<PurchaseWishlistItemEntity | null>;
  create(data: {
    userId: string;
    title: string;
    description: string | null;
    price: number;
    category: WishlistTerm;
    tier: WishlistTier;
    /** Left out = not decided yet. */
    paymentMethod?: WishlistPaymentMethod | null;
    /** Left out = 1, paid in one go. */
    installments?: number;
    plannedDate: Date;
    position: number;
    fundId: string | null;
    transactionId?: string | null;
    purchaseListId?: string | null;
  }): Promise<PurchaseWishlistItemEntity>;
  update(
    id: string,
    userId: string,
    data: Partial<{
      title: string;
      description: string | null;
      price: number;
      purchased: boolean;
      purchasedAt: Date | null;
      category: WishlistTerm;
      tier: WishlistTier;
      paymentMethod: WishlistPaymentMethod | null;
      installments: number;
      plannedDate: Date;
      position: number;
      fundId: string | null;
      transactionId: string | null;
    }>,
  ): Promise<PurchaseWishlistItemEntity | null>;
  delete(id: string, userId: string): Promise<boolean>;
  reorder(userId: string, orderedIds: string[]): Promise<void>;
  getMaxPosition(userId: string): Promise<number>;
}
