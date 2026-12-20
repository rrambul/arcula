import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { PurchaseList } from "@arcula/shared-types";
import {
  PURCHASE_LIST_REPOSITORY,
  type IPurchaseListRepository,
} from "../../domain/repositories/purchase-list.repository.interface";
import { toPurchaseListView } from "../purchase-list-view";

@Injectable()
export class GetPurchaseListUseCase {
  constructor(
    @Inject(PURCHASE_LIST_REPOSITORY)
    private readonly repo: IPurchaseListRepository,
  ) {}

  async execute(id: string, userId: string): Promise<PurchaseList> {
    const list = await this.repo.findByIdAndUserId(id, userId);
    if (!list) throw new NotFoundException("Purchase list not found");
    return toPurchaseListView(list);
  }
}
