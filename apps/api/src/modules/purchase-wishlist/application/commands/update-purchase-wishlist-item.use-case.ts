import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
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

    // A purchase list's entry is priced at the list total, kept in sync by every
    // change to the list. The web form re-sends the unchanged price on every
    // save, so only a different price is refused.
    if (existing.purchaseListId && input.price !== undefined && input.price !== existing.price) {
      throw new BadRequestException("The price of a purchase list entry follows the list");
    }

    await Promise.all([
      this.ownedRefs.assertFund(userId, input.fundId),
      this.ownedRefs.assertTransaction(userId, input.transactionId),
    ]);

    // "Purchased on" has to be stamped the moment the mark is made. updatedAt
    // can't stand in for it: every later write moves it, and a drag-and-drop
    // reorder writes every row, which re-dates the whole purchase history to
    // that day. Undoing the mark clears the date rather than leaving a purchase
    // date on something that isn't purchased.
    const flipped = input.purchased !== undefined && input.purchased !== existing.purchased;
    const data = flipped ? { ...input, purchasedAt: input.purchased ? new Date() : null } : input;

    const updated = await this.repo.update(id, userId, data);
    return updated.toPlain();
  }
}
