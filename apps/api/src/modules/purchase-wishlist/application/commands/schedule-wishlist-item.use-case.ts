import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { ScheduleWishlistItemInput } from "@arcula/shared-validators";
import { TransactionType, TransactionStatus } from "@arcula/shared-types";
import {
  PURCHASE_WISHLIST_REPOSITORY,
  type IPurchaseWishlistRepository,
} from "../../domain/repositories/purchase-wishlist.repository.interface";
import {
  TRANSACTION_REPOSITORY,
  type ITransactionRepository,
} from "../../../transactions/domain/repositories/transaction.repository.interface";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";
import {
  UNIT_OF_WORK,
  type IUnitOfWork,
} from "../../../../infrastructure/unit-of-work/unit-of-work";

/**
 * Schedules a wishlist item against a transaction so it's counted once (as a
 * transaction) instead of being double-counted with a separate planned expense.
 * Either links an existing transaction (`transactionId`) or creates a new planned
 * EXPENSE derived from the item (`categoryId` + the item's price/date/goal).
 */
@Injectable()
export class ScheduleWishlistItemUseCase {
  constructor(
    @Inject(PURCHASE_WISHLIST_REPOSITORY)
    private readonly wishlistRepo: IPurchaseWishlistRepository,
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactionRepo: ITransactionRepository,
    @Inject(UNIT_OF_WORK)
    private readonly uow: IUnitOfWork,
    private readonly ownedRefs: OwnedRefsService,
  ) {}

  async execute(id: string, userId: string, input: ScheduleWishlistItemInput) {
    const item = await this.wishlistRepo.findByIdAndUserId(id, userId);
    if (!item) throw new NotFoundException("Item not found");

    // The web app only offers "schedule" on an unscheduled item. Scheduling a
    // linked one again would create a second expense and leave the first one
    // unlinked but still counting in the month.
    if (item.transactionId) {
      throw new BadRequestException("This item is already scheduled. Unschedule it first.");
    }

    // Both branches take a client-supplied id, and both have to be the caller's
    // own: a foreign transaction can't be linked, and a foreign category can't
    // be written onto the new expense. They're checked before the unit of work
    // opens, so a rejected request never holds a transaction.
    if (input.transactionId) {
      await this.ownedRefs.assertTransaction(userId, input.transactionId);
    } else if (input.categoryId) {
      await this.ownedRefs.assertCategory(userId, input.categoryId);
    } else {
      throw new BadRequestException("Provide transactionId or categoryId");
    }
    const categoryId = input.categoryId;

    // A new expense and the link to it land together, so a failed link can't
    // leave an orphan planned expense counting in the month.
    return this.uow.run(async () => {
      let transactionId: string;
      if (input.transactionId) {
        transactionId = input.transactionId;
      } else {
        // Checked above: without a transactionId the request carries a categoryId.
        if (!categoryId) throw new BadRequestException("Provide transactionId or categoryId");
        const created = await this.transactionRepo.create({
          userId,
          categoryId,
          title: item.title,
          description: item.description,
          amount: item.price,
          date: item.plannedDate,
          type: TransactionType.EXPENSE,
          status: TransactionStatus.PLANNED,
          fundId: item.fundId,
          tags: [],
        });
        transactionId = created.id;
      }

      const updated = await this.wishlistRepo.update(id, userId, { transactionId });
      return updated.toPlain();
    });
  }
}
