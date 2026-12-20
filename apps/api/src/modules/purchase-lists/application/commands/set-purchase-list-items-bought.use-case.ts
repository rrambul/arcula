import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { PurchaseList } from "@arcula/shared-types";
import {
  PURCHASE_LIST_REPOSITORY,
  type IPurchaseListRepository,
} from "../../domain/repositories/purchase-list.repository.interface";
import { PurchaseListSync } from "../purchase-list-sync";

@Injectable()
export class SetPurchaseListItemsBoughtUseCase {
  constructor(
    @Inject(PURCHASE_LIST_REPOSITORY)
    private readonly repo: IPurchaseListRepository,
    private readonly sync: PurchaseListSync,
  ) {}

  /**
   * "Mark all as bought": one statement for the whole list instead of a request
   * per item. Another user's list (or none) is a 404. Ticking items changes no
   * total, so the wishlist entry is left alone.
   */
  async execute(listId: string, userId: string, bought: boolean): Promise<PurchaseList> {
    const list = await this.repo.findByIdAndUserId(listId, userId);
    if (!list) throw new NotFoundException("Purchase list not found");

    await this.repo.setItemsBought(listId, userId, bought);
    return this.sync.reload(listId, userId);
  }
}
