import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { UpdatePurchaseWishlistItemInput } from "@arcula/shared-validators";
import {
  PURCHASE_WISHLIST_REPOSITORY,
  type IPurchaseWishlistRepository,
} from "../../domain/repositories/purchase-wishlist.repository.interface";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";

@Injectable()
export class UpdatePurchaseWishlistItemUseCase {
  constructor(
    @Inject(PURCHASE_WISHLIST_REPOSITORY)
    private readonly repo: IPurchaseWishlistRepository,
    private readonly ownedRefs: OwnedRefsService,
  ) {}

  async execute(id: string, userId: string, input: UpdatePurchaseWishlistItemInput) {
    const existing = await this.repo.findByIdAndUserId(id, userId);
    if (!existing) throw new NotFoundException("Item not found");

    // Refuses a new price on a purchase list's entry; stamps "purchased on".
    const data = existing.edit(input, new Date());

    await Promise.all([
      this.ownedRefs.assertFund(userId, input.fundId),
      this.ownedRefs.assertTransaction(userId, input.transactionId),
    ]);

    const updated = await this.repo.update(id, userId, data);
    if (!updated) throw new NotFoundException("Item not found");
    return updated.toPlain();
  }
}
