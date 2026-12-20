import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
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
import { repriceTail, retitlePatches, slotAt, splitPaid } from "../installment-children";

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
      // A plan can only go back to being hypothetical while nothing has been paid
      // on it — otherwise the ledger would carry paid parcelas for a purchase the
      // app claims was never made.
      if (input.isPlanned !== undefined && input.isPlanned !== existing.isPlanned) {
        if (input.isPlanned) {
          const paidCount = await this.installmentTransactions.count(id, userId, {
            statuses: [TransactionStatus.PAID],
          });
          if (paidCount > 0) {
            throw new BadRequestException(
              "This purchase has paid installments, so it can't go back to being planned",
            );
          }
        }
        updateData.isPlanned = input.isPlanned;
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
        const { paid, unpaid } = splitPaid(children);
        const { tailAmounts } = repriceTail(paid, newTotal, unpaid.length);
        if (unpaid.length === 0) {
          throw new BadRequestException(
            "Every installment is already paid, so the total can't be changed",
          );
        }
        unpaid.forEach((c, i) => perParcela.set(c.id, { amount: slotAt(tailAmounts, i) }));
        updateData.totalAmount = newTotal;
      }

      const updated = await this.repo.update(id, userId, updateData);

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
