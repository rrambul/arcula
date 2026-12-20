import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { PurchaseList } from "@arcula/shared-types";
import {
  PURCHASE_LIST_REPOSITORY,
  type IPurchaseListRepository,
} from "../../domain/repositories/purchase-list.repository.interface";
import { PurchaseListSync } from "../purchase-list-sync";

@Injectable()
export class ReorderPurchaseListItemsUseCase {
  constructor(
    @Inject(PURCHASE_LIST_REPOSITORY)
    private readonly repo: IPurchaseListRepository,
    private readonly sync: PurchaseListSync,
  ) {}

  /**
   * An id that is not one of this list's items (deleted in another tab, in
   * another list, or another user's) is a 404. Without the check the
   * repository's update finds no row and the request fails as a 500.
   * The order changes no total, so the wishlist entry is left alone.
   */
  async execute(listId: string, userId: string, orderedIds: string[]): Promise<PurchaseList> {
    const list = await this.repo.findByIdAndUserId(listId, userId);
    if (!list) throw new NotFoundException("Purchase list not found");
    if (!orderedIds.every((id) => list.hasItem(id))) {
      throw new NotFoundException("Item not found");
    }

    await this.repo.reorderItems(listId, userId, orderedIds);
    return this.sync.reload(listId, userId);
  }
}
