import { Inject, Injectable } from "@nestjs/common";
import {
  PURCHASE_WISHLIST_REPOSITORY,
  type IPurchaseWishlistRepository,
} from "../../domain/repositories/purchase-wishlist.repository.interface";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";

@Injectable()
export class ReorderPurchaseWishlistUseCase {
  constructor(
    @Inject(PURCHASE_WISHLIST_REPOSITORY)
    private readonly repo: IPurchaseWishlistRepository,
    private readonly ownedRefs: OwnedRefsService,
  ) {}

  /**
   * An id that is not one of the caller's items (deleted in another tab, or
   * another user's) is a 404. Without the check the repository's update finds
   * no row and the request fails as a 500.
   */
  async execute(userId: string, orderedIds: string[]): Promise<void> {
    await this.ownedRefs.assertWishlistItems(userId, orderedIds);
    await this.repo.reorder(userId, orderedIds);
  }
}
