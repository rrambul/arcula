import { Inject, Injectable } from "@nestjs/common";
import { TransactionStatus } from "@arcula/shared-types";
import {
  INSTALLMENT_PURCHASE_REPOSITORY,
  type IInstallmentPurchaseRepository,
} from "../../domain/repositories/installment-purchase.repository.interface";

@Injectable()
export class ListInstallmentPurchasesUseCase {
  constructor(
    @Inject(INSTALLMENT_PURCHASE_REPOSITORY)
    private readonly repo: IInstallmentPurchaseRepository,
  ) {}

  async execute(userId: string) {
    const purchases = await this.repo.findAllWithTransactions(userId);

    return purchases.map(({ purchase, transactions }) => ({
      ...purchase.toPlain(),
      transactions,
      paidCount: transactions.filter((t) => t.status === TransactionStatus.PAID).length,
    }));
  }
}
