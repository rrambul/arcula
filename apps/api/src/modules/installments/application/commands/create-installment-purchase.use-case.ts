import { Inject, Injectable } from "@nestjs/common";
import type { CreateInstallmentPurchaseInput } from "@arcula/shared-validators";
import { buildInstallmentSchedule } from "@arcula/shared-utils";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";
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
import { buildInstallmentTitle, todayUtcMs } from "../installment-children";

@Injectable()
export class CreateInstallmentPurchaseUseCase {
  constructor(
    @Inject(INSTALLMENT_PURCHASE_REPOSITORY)
    private readonly repo: IInstallmentPurchaseRepository,
    @Inject(INSTALLMENT_TRANSACTION_REPOSITORY)
    private readonly installmentTransactions: IInstallmentTransactionRepository,
    @Inject(UNIT_OF_WORK)
    private readonly uow: IUnitOfWork,
    private readonly ownedRefs: OwnedRefsService,
  ) {}

  async execute(userId: string, input: CreateInstallmentPurchaseInput) {
    await Promise.all([
      this.ownedRefs.assertCategory(userId, input.categoryId),
      this.ownedRefs.assertCreditCard(userId, input.creditCardId),
      this.ownedRefs.assertFund(userId, input.fundId),
    ]);

    const isPlanned = input.isPlanned ?? false;

    return this.uow.run(async () => {
      const purchase = await this.repo.create({
        userId,
        creditCardId: input.creditCardId ?? null,
        fundId: input.fundId ?? null,
        title: input.title,
        description: input.description ?? null,
        totalAmount: input.totalAmount,
        numInstallments: input.numInstallments,
        firstInstallmentDate: input.firstInstallmentDate,
        isPlanned,
      });

      // Installments already in the past can be recorded as paid up-front when the
      // purchase predates today. Compare on the UTC date only, matching how the
      // schedule builder emits midnight-UTC dates. A purchase the user is only
      // considering has paid nothing yet, so it never takes that path.
      const todayUtc = todayUtcMs();
      const markElapsedAsPaid = !isPlanned && input.markElapsedAsPaid;

      const transactions = buildInstallmentSchedule(
        input.totalAmount,
        input.numInstallments,
        input.firstInstallmentDate,
      ).map((item) => ({
        userId,
        categoryId: input.categoryId,
        creditCardId: input.creditCardId ?? null,
        fundId: input.fundId ?? null,
        installmentPurchaseId: purchase.id,
        installmentNumber: item.number,
        title: buildInstallmentTitle(input.title, item.number, input.numInstallments),
        description: input.description ?? null,
        amount: item.amount,
        date: item.date,
        type: "EXPENSE" as const,
        status:
          markElapsedAsPaid && item.date.getTime() < todayUtc
            ? ("PAID" as const)
            : ("PLANNED" as const),
      }));

      await this.installmentTransactions.createMany(transactions);

      return purchase.toPlain();
    });
  }
}
