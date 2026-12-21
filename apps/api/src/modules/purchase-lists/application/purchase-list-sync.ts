import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { PurchaseList } from "@arcula/shared-types";
import {
  PURCHASE_LIST_REPOSITORY,
  type IPurchaseListRepository,
} from "../domain/repositories/purchase-list.repository.interface";
import type { PurchaseListEntity } from "../domain/entities/purchase-list.entity";
import {
  PURCHASE_WISHLIST_REPOSITORY,
  type IPurchaseWishlistRepository,
} from "../../purchase-wishlist/domain/repositories/purchase-wishlist.repository.interface";
import { entryTitle, listTotals } from "./list-totals";
import { toPurchaseListView } from "./purchase-list-view";

/**
 * Keeps the wishlist entry a list is planned as in line with the list: its
 * price is the list total, its title the list name. Call it inside the unit of
 * work of the write that changed the list, so the two never disagree.
 */
@Injectable()
export class PurchaseListSync {
  constructor(
    @Inject(PURCHASE_LIST_REPOSITORY)
    private readonly lists: IPurchaseListRepository,
    @Inject(PURCHASE_WISHLIST_REPOSITORY)
    private readonly wishlist: IPurchaseWishlistRepository,
  ) {}

  /**
   * Writes the list total onto its entry, and the name too when `retitle` is
   * set: only a rename re-titles, so an entry title edited on the wishlist
   * survives item changes. A list that isn't planned has nothing to sync, and
   * neither has one whose entry was deleted meanwhile (that unplans it).
   */
  async syncEntry(list: PurchaseListEntity, { retitle = false } = {}): Promise<void> {
    if (!list.wishlistItemId) return;
    await this.wishlist.update(list.wishlistItemId, list.userId, {
      price: listTotals(list.items).total,
      ...(retitle ? { title: entryTitle(list.name) } : {}),
    });
  }

  /** The list as it now stands, as the read model. */
  async reload(listId: string, userId: string): Promise<PurchaseList> {
    return toPurchaseListView(await this.load(listId, userId));
  }

  /** After an item write: reloads the list, re-prices its entry, returns the read model. */
  async reloadAndSync(listId: string, userId: string): Promise<PurchaseList> {
    const list = await this.load(listId, userId);
    await this.syncEntry(list);
    return toPurchaseListView(list);
  }

  private async load(listId: string, userId: string): Promise<PurchaseListEntity> {
    const list = await this.lists.findByIdAndUserId(listId, userId);
    if (!list) throw new NotFoundException("Purchase list not found");
    return list;
  }
}
