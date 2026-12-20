import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { RescheduleInstallmentPurchaseInput } from "@arcula/shared-validators";
import { buildInstallmentSchedule } from "@arcula/shared-utils";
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
import {
  buildInstallmentTitle,
  renumberPatches,
  repriceTail,
  slotAt,
  splitPaid,
} from "../installment-children";

/**
 * Rebuilds a plan's shape: move its start date, change how many parcelas it has,
 * re-price it, or any combination.
 *
 * Paid parcelas are load-bearing history — money that already left the account —
 * so they keep their date, amount and position, and only the unpaid tail is
 * rewritten around them. That's the same invariant the total-only re-price on
 * the purchase already enforces, applied to the whole schedule.
 */
@Injectable()
export class RescheduleInstallmentPurchaseUseCase {
  constructor(
    @Inject(INSTALLMENT_PURCHASE_REPOSITORY)
    private readonly repo: IInstallmentPurchaseRepository,
    @Inject(INSTALLMENT_TRANSACTION_REPOSITORY)
    private readonly installmentTransactions: IInstallmentTransactionRepository,
    @Inject(UNIT_OF_WORK)
    private readonly uow: IUnitOfWork,
  ) {}

  async execute(id: string, userId: string, input: RescheduleInstallmentPurchaseInput) {
    const purchase = await this.repo.findByIdAndUserId(id, userId);
    if (!purchase) throw new NotFoundException("Installment purchase not found");

    const children = await this.installmentTransactions.findByPurchase(id, userId, "installment");

    const { paid, unpaid } = splitPaid(children);

    const totalAmount = input.totalAmount ?? purchase.totalAmount;
    const numInstallments = input.numInstallments ?? purchase.numInstallments;
    const firstInstallmentDate = input.firstInstallmentDate ?? purchase.firstInstallmentDate;

    // Moving the start date shifts every slot, including the ones already paid —
    // and paid parcelas don't move, so the purchase would end up claiming a start
    // date none of its installments has.
    if (
      input.firstInstallmentDate !== undefined &&
      paid.length > 0 &&
      input.firstInstallmentDate.getTime() !== purchase.firstInstallmentDate.getTime()
    ) {
      throw new BadRequestException(
        "This purchase has paid installments, so its start date can't be moved",
      );
    }

    if (numInstallments < paid.length) {
      throw new BadRequestException(
        `This purchase already has ${paid.length} paid installments, so it can't be shortened below that`,
      );
    }
    const tailCount = numInstallments - paid.length;
    const { tailAmount, tailAmounts } = repriceTail(paid, totalAmount, tailCount);

    if (tailCount === 0) {
      if (tailAmount !== 0) {
        throw new BadRequestException(
          "Every installment is already paid, so the total has to match what was paid",
        );
      }
    } else if (tailAmount <= 0) {
      throw new BadRequestException(
        "The remaining installments would be worth nothing — lower the number of installments instead",
      );
    }

    // The full schedule is laid out from the (possibly new) start date; the paid
    // parcelas keep the leading slots, so the tail picks up from where they end.
    const schedule = buildInstallmentSchedule(totalAmount, numInstallments, firstInstallmentDate);

    // New rows inherit from an existing parcela rather than the purchase, so
    // per-parcela edits (a different category, a different card) carry forward.
    const template = unpaid[unpaid.length - 1] ?? paid[paid.length - 1];
    if (!template) {
      throw new BadRequestException("This purchase has no installments to reschedule");
    }

    const reuse = unpaid.slice(0, tailCount);
    const surplus = unpaid.slice(tailCount);
    const shortfall = tailCount - reuse.length;

    const updated = await this.uow.run(async () => {
      await this.installmentTransactions.updateEach(userId, [
        // Paid parcelas keep everything but their title, which has to track the
        // new plan length.
        ...renumberPatches(paid, purchase.title, numInstallments),
        // The reused unpaid rows take the slots after the paid ones.
        ...renumberPatches(reuse, purchase.title, numInstallments, paid.length + 1).map(
          ({ id: childId, patch }, i) => ({
            id: childId,
            patch: {
              ...patch,
              amount: slotAt(tailAmounts, i),
              date: slotAt(schedule, paid.length + i).date,
            },
          }),
        ),
      ]);

      if (surplus.length > 0) {
        await this.installmentTransactions.deleteMany(id, userId, {
          ids: surplus.map((c) => c.id),
        });
      }

      if (shortfall > 0) {
        await this.installmentTransactions.createMany(
          Array.from({ length: shortfall }, (_, i) => {
            const slot = paid.length + reuse.length + i;
            return {
              userId,
              categoryId: template.categoryId,
              creditCardId: template.creditCardId,
              fundId: template.fundId,
              installmentPurchaseId: id,
              installmentNumber: slot + 1,
              title: buildInstallmentTitle(purchase.title, slot + 1, numInstallments),
              description: template.description,
              amount: slotAt(tailAmounts, reuse.length + i),
              date: slotAt(schedule, slot).date,
              type: "EXPENSE" as const,
              status: "PLANNED" as const,
            };
          }),
        );
      }

      return this.repo.update(id, userId, { totalAmount, numInstallments, firstInstallmentDate });
    });

    return updated.toPlain();
  }
}
