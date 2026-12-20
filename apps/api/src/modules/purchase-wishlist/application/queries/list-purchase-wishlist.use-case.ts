import { Inject, Injectable } from "@nestjs/common";
import {
  PURCHASE_WISHLIST_REPOSITORY,
  type IPurchaseWishlistRepository,
} from "../../domain/repositories/purchase-wishlist.repository.interface";

@Injectable()
export class ListPurchaseWishlistUseCase {
  constructor(
    @Inject(PURCHASE_WISHLIST_REPOSITORY)
    private readonly repo: IPurchaseWishlistRepository,
  ) {}

  async execute(userId: string) {
    const items = await this.repo.findAllByUserId(userId);
    return items.map((i) => i.toPlain());
  }
}
