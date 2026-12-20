import { Inject, Injectable } from "@nestjs/common";
import type { PurchaseList } from "@arcula/shared-types";
import type { CreatePurchaseListInput } from "@arcula/shared-validators";
import {
  PURCHASE_LIST_REPOSITORY,
  type IPurchaseListRepository,
} from "../../domain/repositories/purchase-list.repository.interface";
import { toPurchaseListView } from "../purchase-list-view";

@Injectable()
export class CreatePurchaseListUseCase {
  constructor(
    @Inject(PURCHASE_LIST_REPOSITORY)
    private readonly repo: IPurchaseListRepository,
  ) {}

  async execute(userId: string, input: CreatePurchaseListInput): Promise<PurchaseList> {
    const list = await this.repo.create({
      userId,
      name: input.name,
      notes: input.notes ?? null,
    });
    return toPurchaseListView(list);
  }
}
