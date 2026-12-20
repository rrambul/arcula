import { Inject, Injectable } from "@nestjs/common";
import type { CreatePurchaseWishlistItemInput } from "@arcula/shared-validators";
import {
  PURCHASE_WISHLIST_REPOSITORY,
  type IPurchaseWishlistRepository,
} from "../../domain/repositories/purchase-wishlist.repository.interface";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";

@Injectable()
export class CreatePurchaseWishlistItemUseCase {
  constructor(
    @Inject(PURCHASE_WISHLIST_REPOSITORY)
    private readonly repo: IPurchaseWishlistRepository,
    private readonly ownedRefs: OwnedRefsService,
  ) {}

  async execute(userId: string, input: CreatePurchaseWishlistItemInput) {
    await this.ownedRefs.assertFund(userId, input.fundId);

    const maxPosition = await this.repo.getMaxPosition(userId);

    const item = await this.repo.create({
      userId,
      title: input.title,
      description: input.description ?? null,
      price: input.price,
      category: input.category,
      tier: input.tier,
      paymentMethod: input.paymentMethod ?? null,
      installments: input.installments ?? 1,
      plannedDate: input.plannedDate,
      position: maxPosition + 1,
      fundId: input.fundId ?? null,
    });
    return item.toPlain();
  }
}
