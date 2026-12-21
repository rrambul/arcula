import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { PurchaseList } from "@arcula/shared-types";
import type { UpdatePurchaseListItemInput } from "@arcula/shared-validators";
import {
  PURCHASE_LIST_REPOSITORY,
  type IPurchaseListRepository,
} from "../../domain/repositories/purchase-list.repository.interface";
import {
  UNIT_OF_WORK,
  type IUnitOfWork,
} from "../../../../infrastructure/unit-of-work/unit-of-work";
import { PurchaseListSync } from "../purchase-list-sync";

@Injectable()
export class UpdatePurchaseListItemUseCase {
  constructor(
    @Inject(PURCHASE_LIST_REPOSITORY)
    private readonly repo: IPurchaseListRepository,
    @Inject(UNIT_OF_WORK)
    private readonly uow: IUnitOfWork,
    private readonly sync: PurchaseListSync,
  ) {}

  async execute(
    listId: string,
    itemId: string,
    userId: string,
    input: UpdatePurchaseListItemInput,
  ): Promise<PurchaseList> {
    const list = await this.repo.findByIdAndUserId(listId, userId);
    if (!list) throw new NotFoundException("Purchase list not found");
    if (!list.hasItem(itemId)) throw new NotFoundException("Item not found");

    // The item change and the re-priced wishlist entry land together.
    return this.uow.run(async () => {
      if (!(await this.repo.updateItem(itemId, listId, userId, input))) {
        throw new NotFoundException("Item not found");
      }
      return this.sync.reloadAndSync(listId, userId);
    });
  }
}
