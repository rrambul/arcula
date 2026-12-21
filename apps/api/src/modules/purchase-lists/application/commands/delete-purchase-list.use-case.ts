import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  PURCHASE_LIST_REPOSITORY,
  type IPurchaseListRepository,
} from "../../domain/repositories/purchase-list.repository.interface";

@Injectable()
export class DeletePurchaseListUseCase {
  constructor(
    @Inject(PURCHASE_LIST_REPOSITORY)
    private readonly repo: IPurchaseListRepository,
  ) {}

  /** The list's items and its wishlist entry go with it (Cascade foreign keys). */
  async execute(id: string, userId: string): Promise<void> {
    const existing = await this.repo.findByIdAndUserId(id, userId);
    if (!existing) throw new NotFoundException("Purchase list not found");

    if (!(await this.repo.delete(id, userId)))
      throw new NotFoundException("Purchase list not found");
  }
}
