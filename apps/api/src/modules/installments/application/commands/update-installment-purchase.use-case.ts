import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { UpdateInstallmentPurchaseInput } from "@arcula/shared-validators";
import { TransactionStatus } from "@arcula/shared-types";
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
  type InstallmentTransactionPatch,
} from "../../domain/repositories/installment-transaction.repository.interface";
import { retitlePatches, slotAt, splitPaid, spreadTail } from "../installment-children";

@Injectable()
export class UpdateInstallmentPurchaseUseCase {
  constructor(
    @Inject(INSTALLMENT_PURCHASE_REPOSITORY)
    private readonly repo: IInstallmentPurchaseRepository,
    @Inject(INSTALLMENT_TRANSACTION_REPOSITORY)
    private readonly installmentTransactions: IInstallmentTransactionRepository,
    @Inject(UNIT_OF_WORK)
    private readonly uow: IUnitOfWork,
    private readonly ownedRefs: OwnedRefsService,
  ) {}

  async execute(id: string, userId: string, input: UpdateInstallmentPurchaseInput) {
    const existing = await this.repo.findByIdAndUserId(id, userId);
    if (!existing) throw new NotFoundException("Installment purchase not found");

    await Promise.all([
      this.ownedRefs.assertCategory(userId, input.categoryId),
      this.ownedRefs.assertCreditCard(userId, input.creditCardId),
      this.ownedRefs.assertFund(userId, input.fundId),
    ]);

    const updateData: Partial<{
      title: string;
      description: string | null;
      totalAmount: number;
      creditCardId: string | null;
      fundId: string | null;
      isPlanned: boolean;
    }> = {};

    if (input.title !== undefined) updateData.title = input.title;
    if (input.description !== undefined) updateData.description = input.description;
    if (input.creditCardId !== undefined) updateData.creditCardId = input.creditCardId;
    if (input.fundId !== undefined) updateData.fundId = input.fundId;

    const newTotal =
      input.totalAmount !== undefined && input.totalAmount !== existing.totalAmount
        ? input.totalAmount
        : undefined;
    const newTitle =
      input.title !== undefined && input.title !== existing.title ? input.title : undefined;

    return this.uow.run(async () => {
      if (input.isPlanned !== undefined && input.isPlanned !== existing.isPlanned) {
        // Only a move back to planned depends on what was paid; the entity
        // refuses it while any parcela is.
        const paidCount = input.isPlanned
          ? await this.installmentTransactions.count(id, userId, {
              statuses: [TransactionStatus.PAID],
            })
          : 0;
        Object.assign(updateData, existing.setPlanned(input.isPlanned, paidCount));
      }

      // Each parcela's own changes (a new amount, a new title), merged by id so
      // the children are read and written once however many fields changed.
      const perParcela = new Map<string, InstallmentTransactionPatch>();
      const children =
        newTotal !== undefined || newTitle !== undefined
          ? await this.installmentTransactions.findByPurchase(id, userId, "installment")
          : [];

      // Re-price the plan: keep already-paid installments untouched and spread the
      // new remaining balance across the unpaid ones, so the payments still sum to
      // the new total. The number of installments is not changed here.
      if (newTotal !== undefined) {
        const { unpaid } = splitPaid(children);
        // Refuses a total below what was paid, or a plan with nothing left unpaid.
        const tailAmounts = spreadTail(existing.reprice(children, newTotal), unpaid.length);
        unpaid.forEach((c, i) => perParcela.set(c.id, { amount: slotAt(tailAmounts, i) }));
        updateData.totalAmount = newTotal;
      }

      const updated = await this.repo.update(id, userId, updateData);
      if (!updated) throw new NotFoundException("Installment purchase not found");

      // Fields the parcelas carry a copy of. Editing the purchase has to rewrite
      // them, or the plan and the rows in the month view quietly disagree — which
      // is what used to happen to every renamed purchase.
      const childPatch: Partial<{
        categoryId: string;
        creditCardId: string | null;
        fundId: string | null;
        description: string | null;
      }> = {};
      if (input.categoryId !== undefined) childPatch.categoryId = input.categoryId;
      if (input.creditCardId !== undefined) childPatch.creditCardId = input.creditCardId;
      if (input.fundId !== undefined) childPatch.fundId = input.fundId;
      if (input.description !== undefined) childPatch.description = input.description;

      if (Object.keys(childPatch).length > 0) {
        await this.installmentTransactions.updateMany(id, userId, undefined, childPatch);
      }

      // The title is per-parcela ("Sofá (3/12)"), so it can't go through updateMany.
      if (newTitle !== undefined) {
        for (const { id: childId, patch } of retitlePatches(
          children,
          newTitle,
          existing.numInstallments,
        )) {
          perParcela.set(childId, { ...perParcela.get(childId), ...patch });
        }
      }

      if (newTotal !== undefined || newTitle !== undefined) {
        await this.installmentTransactions.updateEach(
          userId,
          [...perParcela].map(([childId, patch]) => ({ id: childId, patch })),
        );
      }

      return updated.toPlain();
    });
  }
}
