import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { PurchaseList } from "@arcula/shared-types";
import type { CreatePurchaseListItemInput } from "@arcula/shared-validators";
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
export class CreatePurchaseListItemUseCase {
  constructor(
    @Inject(PURCHASE_LIST_REPOSITORY)
    private readonly repo: IPurchaseListRepository,
    @Inject(UNIT_OF_WORK)
    private readonly uow: IUnitOfWork,
    private readonly sync: PurchaseListSync,
  ) {}

  async execute(
    listId: string,
    userId: string,
    input: CreatePurchaseListItemInput,
  ): Promise<PurchaseList> {
    const list = await this.repo.findByIdAndUserId(listId, userId);
    if (!list) throw new NotFoundException("Purchase list not found");

    // The new item and the re-priced wishlist entry land together.
    return this.uow.run(async () => {
      await this.repo.createItem({
        userId,
        listId,
        name: input.name,
        unitPrice: input.unitPrice,
        quantity: input.quantity,
        bought: input.bought,
        store: input.store ?? null,
        link: input.link ?? null,
        notes: input.notes ?? null,
        position: list.nextItemPosition(),
      });
      return this.sync.reloadAndSync(listId, userId);
    });
  }
}
