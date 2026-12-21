import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  PURCHASE_WISHLIST_REPOSITORY,
  type IPurchaseWishlistRepository,
} from "../../domain/repositories/purchase-wishlist.repository.interface";

@Injectable()
export class DeletePurchaseWishlistItemUseCase {
  constructor(
    @Inject(PURCHASE_WISHLIST_REPOSITORY)
    private readonly repo: IPurchaseWishlistRepository,
  ) {}

  async execute(id: string, userId: string): Promise<void> {
    const existing = await this.repo.findByIdAndUserId(id, userId);
    if (!existing) throw new NotFoundException("Item not found");

    if (!(await this.repo.delete(id, userId))) throw new NotFoundException("Item not found");
  }
}
