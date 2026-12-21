import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  TRANSACTION_REPOSITORY,
  type ITransactionRepository,
} from "../../domain/repositories/transaction.repository.interface";
import { DeleteInstallmentPurchaseUseCase } from "../../../installments/application/commands/delete-installment-purchase.use-case";

@Injectable()
export class DeleteTransactionUseCase {
  constructor(
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactionRepo: ITransactionRepository,
    private readonly deleteInstallmentPurchase: DeleteInstallmentPurchaseUseCase,
  ) {}

  async execute(id: string, userId: string): Promise<void> {
    const existing = await this.transactionRepo.findByIdAndUserId(id, userId);
    if (!existing) {
      throw new NotFoundException("Transaction not found");
    }

    // A transaction linked to an installment purchase is one of that purchase's
    // auto-generated installments. Deleting it removes the whole purchase, which
    // cascades to the sibling installments, rather than leaving a partial plan.
    if (existing.installmentPurchaseId) {
      await this.deleteInstallmentPurchase.execute(existing.installmentPurchaseId, userId);
      return;
    }

    if (!(await this.transactionRepo.delete(id, userId))) {
      throw new NotFoundException("Transaction not found");
    }
  }
}
