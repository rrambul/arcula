import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { TransactionStatus } from "@arcula/shared-types";
import type { BulkUpdateInstallmentTransactionsInput } from "@arcula/shared-validators";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";
import {
  INSTALLMENT_PURCHASE_REPOSITORY,
  type IInstallmentPurchaseRepository,
} from "../../domain/repositories/installment-purchase.repository.interface";
import {
  INSTALLMENT_TRANSACTION_REPOSITORY,
  type IInstallmentTransactionRepository,
} from "../../domain/repositories/installment-transaction.repository.interface";

/**
 * Edits many parcelas of one purchase at once — recategorize the whole plan,
 * move it to another card, mark a range paid.
 *
 * Amount is deliberately not editable here: re-pricing has to redistribute
 * across the plan so the parcelas still sum to the total, which is what
 * updating the purchase's `totalAmount` does.
 */
@Injectable()
export class BulkUpdateInstallmentTransactionsUseCase {
  constructor(
    @Inject(INSTALLMENT_PURCHASE_REPOSITORY)
    private readonly repo: IInstallmentPurchaseRepository,
    @Inject(INSTALLMENT_TRANSACTION_REPOSITORY)
    private readonly installmentTransactions: IInstallmentTransactionRepository,
    private readonly ownedRefs: OwnedRefsService,
  ) {}

  async execute(
    purchaseId: string,
    userId: string,
    input: BulkUpdateInstallmentTransactionsInput,
  ): Promise<{ updated: number }> {
    const purchase = await this.repo.findByIdAndUserId(purchaseId, userId);
    if (!purchase) throw new NotFoundException("Installment purchase not found");

    if (purchase.isPlanned && input.patch.status === TransactionStatus.PAID) {
      throw new BadRequestException(
        "This purchase hasn't been confirmed yet, so its installments can't be marked paid",
      );
    }

    await Promise.all([
      this.ownedRefs.assertCategory(userId, input.patch.categoryId),
      this.ownedRefs.assertCreditCard(userId, input.patch.creditCardId),
      this.ownedRefs.assertFund(userId, input.patch.fundId),
    ]);

    const updated = await this.installmentTransactions.updateMany(
      purchaseId,
      userId,
      input.select,
      input.patch,
    );

    return { updated };
  }
}
