import type { PurchaseListEntity } from "../entities/purchase-list.entity";
import type { PurchaseListItemEntity } from "../entities/purchase-list-item.entity";

export const PURCHASE_LIST_REPOSITORY = Symbol("IPurchaseListRepository");

export interface NewPurchaseListItem {
  userId: string;
  listId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  bought: boolean;
  store: string | null;
  link: string | null;
  notes: string | null;
  position: number;
}

export type PurchaseListItemPatch = Partial<{
  name: string;
  unitPrice: number;
  quantity: number;
  bought: boolean;
  store: string | null;
  link: string | null;
  notes: string | null;
}>;

/**
 * Lists come back with their items (by position) and the id and date of the
 * wishlist entry they're planned as, so a read never needs a second query.
 */
export interface IPurchaseListRepository {
  /** Newest list first. */
  findAllByUserId(userId: string): Promise<PurchaseListEntity[]>;
  findByIdAndUserId(id: string, userId: string): Promise<PurchaseListEntity | null>;
  create(data: { userId: string; name: string; notes: string | null }): Promise<PurchaseListEntity>;
  update(
    id: string,
    userId: string,
    data: Partial<{ name: string; notes: string | null }>,
  ): Promise<PurchaseListEntity | null>;
  delete(id: string, userId: string): Promise<boolean>;
  createItem(data: NewPurchaseListItem): Promise<PurchaseListItemEntity>;
  updateItem(
    itemId: string,
    listId: string,
    userId: string,
    data: PurchaseListItemPatch,
  ): Promise<PurchaseListItemEntity | null>;
  deleteItem(itemId: string, listId: string, userId: string): Promise<boolean>;
  /** Positions each item by its index in `orderedIds`, all in one transaction. */
  reorderItems(listId: string, userId: string, orderedIds: string[]): Promise<void>;
  /** Sets `bought` on every item of the list in one statement. */
  setItemsBought(listId: string, userId: string, bought: boolean): Promise<void>;
}
