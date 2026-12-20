import { randomUUID } from "crypto";
import { Inject, Injectable } from "@nestjs/common";
import type { ImportCommitInput } from "@arcula/shared-validators";
import type { ImportCommitResult } from "@arcula/shared-types";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";
import {
  UNIT_OF_WORK,
  type IUnitOfWork,
} from "../../../../infrastructure/unit-of-work/unit-of-work";
import {
  CREDIT_CARD_REPOSITORY,
  type ICreditCardRepository,
} from "../../../credit-cards/domain/repositories/credit-card.repository.interface";
import {
  INSTALLMENT_PURCHASE_REPOSITORY,
  type IInstallmentPurchaseRepository,
} from "../../../installments/domain/repositories/installment-purchase.repository.interface";
import {
  TRANSACTION_REPOSITORY,
  type ITransactionRepository,
} from "../../../transactions/domain/repositories/transaction.repository.interface";
import { planImportWrites } from "../import-writes";

@Injectable()
export class CommitImportUseCase {
  constructor(
    @Inject(CREDIT_CARD_REPOSITORY)
    private readonly cardRepo: ICreditCardRepository,
    @Inject(INSTALLMENT_PURCHASE_REPOSITORY)
    private readonly installmentRepo: IInstallmentPurchaseRepository,
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactionRepo: ITransactionRepository,
    @Inject(UNIT_OF_WORK)
    private readonly uow: IUnitOfWork,
    private readonly ownedRefs: OwnedRefsService,
  ) {}

  async execute(userId: string, input: ImportCommitInput): Promise<ImportCommitResult> {
    // 0. Every reference in the batch has to be the caller's own. The card is
    //    checked once and the categories as one distinct set, so a 1000-row
    //    import costs two queries rather than one per row.
    await Promise.all([
      this.ownedRefs.assertCreditCard(userId, input.creditCardId),
      this.ownedRefs.assertCategories(
        userId,
        input.rows.map((r) => r.categoryId),
      ),
    ]);

    // The card, the plans and the plain rows land together: a failure part way
    // through leaves nothing behind for the user to clean up before retrying.
    return this.uow.run(async () => {
      // 1. Resolve the target card (create it if the user opted to).
      let creditCardId = input.creditCardId ?? null;
      let cardCreated = false;
      if (input.newCard) {
        const card = await this.cardRepo.create({
          userId,
          name: input.newCard.name,
          brand: input.newCard.brand ?? null,
          creditLimit: input.newCard.creditLimit,
          closingDay: input.newCard.closingDay,
          dueDay: input.newCard.dueDay,
          color: input.newCard.color ?? null,
          icon: input.newCard.icon ?? null,
        });
        creditCardId = card.id;
        cardCreated = true;
      }

      // 2. The installment plans, then their parcelas and the plain rows, in
      //    one bulk write each.
      const writes = planImportWrites(userId, creditCardId, input.rows, randomUUID);
      if (writes.purchases.length > 0) {
        await this.installmentRepo.createMany(writes.purchases);
      }
      await this.transactionRepo.createMany(writes.transactions);

      return {
        transactionsCreated: writes.plainCount,
        installmentPurchasesCreated: writes.purchases.length,
        cardCreated,
      };
    });
  }
}
