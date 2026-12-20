import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { PurchaseList } from "@arcula/shared-types";
import type { PlanPurchaseListInput } from "@arcula/shared-validators";
import {
  PURCHASE_LIST_REPOSITORY,
  type IPurchaseListRepository,
} from "../../domain/repositories/purchase-list.repository.interface";
import {
  PURCHASE_WISHLIST_REPOSITORY,
  type IPurchaseWishlistRepository,
} from "../../../purchase-wishlist/domain/repositories/purchase-wishlist.repository.interface";
import {
  UNIT_OF_WORK,
  type IUnitOfWork,
} from "../../../../infrastructure/unit-of-work/unit-of-work";
import { entryTitle, listTotals } from "../list-totals";
import { PurchaseListSync } from "../purchase-list-sync";

/**
 * Plans a list into a month: creates the one wishlist entry that stands for it,
 * titled with the list name and priced at the list total. Moving it to another
 * month is the wishlist's own PATCH of `plannedDate`; deleting the entry
 * unplans the list.
 */
@Injectable()
export class PlanPurchaseListUseCase {
  constructor(
    @Inject(PURCHASE_LIST_REPOSITORY)
    private readonly repo: IPurchaseListRepository,
    @Inject(PURCHASE_WISHLIST_REPOSITORY)
    private readonly wishlist: IPurchaseWishlistRepository,
    @Inject(UNIT_OF_WORK)
    private readonly uow: IUnitOfWork,
    private readonly sync: PurchaseListSync,
  ) {}

  async execute(
    listId: string,
    userId: string,
    input: PlanPurchaseListInput,
  ): Promise<PurchaseList> {
    const list = await this.repo.findByIdAndUserId(listId, userId);
    if (!list) throw new NotFoundException("Purchase list not found");

    // A list is planned in one month at a time (purchase_list_id is unique).
    if (list.wishlistItemId) {
      throw new BadRequestException(
        "This list is already planned. Move its wishlist entry instead.",
      );
    }

    return this.uow.run(async () => {
      const maxPosition = await this.wishlist.getMaxPosition(userId);
      await this.wishlist.create({
        userId,
        title: entryTitle(list.name),
        description: null,
        price: listTotals(list.items).total,
        category: input.category,
        tier: input.tier,
        plannedDate: input.plannedDate,
        position: maxPosition + 1,
        fundId: null,
        purchaseListId: list.id,
      });
      return this.sync.reload(listId, userId);
    });
  }
}
