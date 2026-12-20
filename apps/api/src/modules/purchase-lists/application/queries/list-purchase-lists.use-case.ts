import { Inject, Injectable } from "@nestjs/common";
import type { PurchaseList } from "@arcula/shared-types";
import {
  PURCHASE_LIST_REPOSITORY,
  type IPurchaseListRepository,
} from "../../domain/repositories/purchase-list.repository.interface";
import { toPurchaseListView } from "../purchase-list-view";

@Injectable()
export class ListPurchaseListsUseCase {
  constructor(
    @Inject(PURCHASE_LIST_REPOSITORY)
    private readonly repo: IPurchaseListRepository,
  ) {}

  async execute(userId: string): Promise<PurchaseList[]> {
    const lists = await this.repo.findAllByUserId(userId);
    return lists.map(toPurchaseListView);
  }
}
