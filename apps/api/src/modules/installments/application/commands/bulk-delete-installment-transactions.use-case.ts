import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { BulkDeleteInstallmentTransactionsInput } from "@arcula/shared-validators";
import {
  UNIT_OF_WORK,
  type IUnitOfWork,
} from "../../../../infrastructure/unit-of-work/unit-of-work";
import {
  INSTALLMENT_PURCHASE_REPOSITORY,
  type IInstallmentPurchaseRepository,
} from "../../domain/repositories/installment-purchase.repository.interface";
import {
  INSTALLMENT_TRANSACTION_REPOSITORY,
  type IInstallmentTransactionRepository,
} from "../../domain/repositories/installment-transaction.repository.interface";
import { renumberPatches, slotAt, sumAmounts } from "../installment-children";

/**
 * Drops some of a purchase's parcelas — paying a plan off early, or trimming a
 * tail that was never going to be charged.
 *
 * The survivors are renumbered from 1 and re-titled, and the purchase's total,
 * length and start date are re-derived from them. Leaving the old numbering in
 * place would put "Sofá (7/12)" in a plan that now has six parcelas, so the
 * plan and the rows in the month view would disagree about what it costs.
 */
@Injectable()
export class BulkDeleteInstallmentTransactionsUseCase {
  constructor(
    @Inject(INSTALLMENT_PURCHASE_REPOSITORY)
    private readonly repo: IInstallmentPurchaseRepository,
    @Inject(INSTALLMENT_TRANSACTION_REPOSITORY)
    private readonly installmentTransactions: IInstallmentTransactionRepository,
    @Inject(UNIT_OF_WORK)
    private readonly uow: IUnitOfWork,
  ) {}

  async execute(
    purchaseId: string,
    userId: string,
    input: BulkDeleteInstallmentTransactionsInput,
  ): Promise<{ deleted: number; numInstallments: number; totalAmount: number }> {
    const purchase = await this.repo.findByIdAndUserId(purchaseId, userId);
    if (!purchase) throw new NotFoundException("Installment purchase not found");

    return this.uow.run(async () => {
      const [doomed, total] = await Promise.all([
        this.installmentTransactions.count(purchaseId, userId, input.select),
        this.installmentTransactions.count(purchaseId, userId),
      ]);

      if (doomed === 0) {
        throw new BadRequestException("No installments matched");
      }
      if (doomed >= total) {
        throw new BadRequestException(
          "That would remove every installment — delete the purchase instead",
        );
      }

      await this.installmentTransactions.deleteMany(purchaseId, userId, input.select);

      const survivors = await this.installmentTransactions.findByPurchase(
        purchaseId,
        userId,
        "date",
      );

      const numInstallments = survivors.length;
      const totalAmount = sumAmounts(survivors);

      await this.installmentTransactions.updateEach(
        userId,
        renumberPatches(survivors, purchase.title, numInstallments),
      );
      await this.repo.update(purchaseId, userId, {
        numInstallments,
        totalAmount,
        firstInstallmentDate: slotAt(survivors, 0).date,
      });

      return { deleted: doomed, numInstallments, totalAmount };
    });
  }
}
