import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { PurchaseList } from "@arcula/shared-types";
import type { UpdatePurchaseListInput } from "@arcula/shared-validators";
import {
  PURCHASE_LIST_REPOSITORY,
  type IPurchaseListRepository,
} from "../../domain/repositories/purchase-list.repository.interface";
import {
  UNIT_OF_WORK,
  type IUnitOfWork,
} from "../../../../infrastructure/unit-of-work/unit-of-work";
import { PurchaseListSync } from "../purchase-list-sync";
import { toPurchaseListView } from "../purchase-list-view";

@Injectable()
export class UpdatePurchaseListUseCase {
  constructor(
    @Inject(PURCHASE_LIST_REPOSITORY)
    private readonly repo: IPurchaseListRepository,
    @Inject(UNIT_OF_WORK)
    private readonly uow: IUnitOfWork,
    private readonly sync: PurchaseListSync,
  ) {}

  async execute(id: string, userId: string, input: UpdatePurchaseListInput): Promise<PurchaseList> {
    const existing = await this.repo.findByIdAndUserId(id, userId);
    if (!existing) throw new NotFoundException("Purchase list not found");

    const renamed = input.name !== undefined && input.name !== existing.name;

    // The rename and the wishlist entry's new title land together.
    return this.uow.run(async () => {
      const updated = await this.repo.update(id, userId, input);
      if (!updated) throw new NotFoundException("Purchase list not found");
      if (renamed) await this.sync.syncEntry(updated, { retitle: true });
      return toPurchaseListView(updated);
    });
  }
}
