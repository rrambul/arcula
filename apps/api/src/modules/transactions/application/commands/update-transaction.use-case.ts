import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "crypto";
import type { UpdateTransactionInput } from "@arcula/shared-validators";
import { RecurrenceFrequency, TransactionStatus } from "@arcula/shared-types";
import { toUtcMonth } from "@arcula/shared-utils";
import {
  TRANSACTION_REPOSITORY,
  type ITransactionRepository,
} from "../../domain/repositories/transaction.repository.interface";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";
import {
  UNIT_OF_WORK,
  type IUnitOfWork,
} from "../../../../infrastructure/unit-of-work/unit-of-work";
import {
  INSTALLMENT_PURCHASE_REPOSITORY,
  type IInstallmentPurchaseRepository,
} from "../../../installments/domain/repositories/installment-purchase.repository.interface";
import {
  INSTALLMENT_TRANSACTION_REPOSITORY,
  type IInstallmentTransactionRepository,
} from "../../../installments/domain/repositories/installment-transaction.repository.interface";
import { recurrenceDates } from "../recurrence";

@Injectable()
export class UpdateTransactionUseCase {
  constructor(
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactionRepo: ITransactionRepository,
    @Inject(INSTALLMENT_PURCHASE_REPOSITORY)
    private readonly installmentPurchases: IInstallmentPurchaseRepository,
    @Inject(INSTALLMENT_TRANSACTION_REPOSITORY)
    private readonly installmentTransactions: IInstallmentTransactionRepository,
    @Inject(UNIT_OF_WORK)
    private readonly uow: IUnitOfWork,
    private readonly ownedRefs: OwnedRefsService,
  ) {}

  async execute(id: string, userId: string, input: UpdateTransactionInput) {
    const existing = await this.transactionRepo.findByIdAndUserId(id, userId);
    if (!existing) {
      throw new NotFoundException("Transaction not found");
    }

    await Promise.all([
      this.ownedRefs.assertCategory(userId, input.categoryId),
      this.ownedRefs.assertCreditCard(userId, input.creditCardId),
      this.ownedRefs.assertFund(userId, input.fundId),
    ]);

    const { recurrenceEndDate, ...updateData } = input;

    // Nothing on a purchase the user is only considering is ever PAID (the bulk
    // status endpoint skips these parcelas for the same reason).
    if (updateData.status === TransactionStatus.PAID && existing.installmentPurchaseId) {
      const purchase = await this.installmentPurchases.findByIdAndUserId(
        existing.installmentPurchaseId,
        userId,
      );
      if (purchase?.isPlanned) {
        throw new BadRequestException(
          "An installment of a planned purchase can't be marked paid. Confirm the purchase first.",
        );
      }
    }

    // Switching a recurring row to one-time takes it out of its series, so
    // deleting the series no longer deletes it.
    const leavesSeries =
      updateData.recurrenceFrequency === null && existing.recurringGroupId !== null;

    return this.uow.run(async () => {
      // Update the current transaction first
      const updated = await this.transactionRepo.update(id, userId, updateData);

      // When one payment of an installment purchase is re-priced, keep the
      // purchase's stored total in sync with the sum of its payments.
      if (existing.installmentPurchaseId && updateData.amount !== undefined) {
        const totalAmount = await this.installmentTransactions.sumAmount(
          existing.installmentPurchaseId,
          userId,
        );
        await this.installmentPurchases.update(existing.installmentPurchaseId, userId, {
          totalAmount,
        });
      }

      if (leavesSeries) {
        await this.transactionRepo.setRecurringGroupId(id, userId, null);
        return { ...updated.toPlain(), recurringGroupId: null };
      }

      // If recurrenceEndDate is provided, generate recurring copies from this transaction
      if (recurrenceEndDate) {
        const recurringGroupId = existing.recurringGroupId ?? randomUUID();
        const baseDate = updateData.date ? new Date(updateData.date) : existing.date;
        const endDate = new Date(recurrenceEndDate);
        const frequency =
          updated.recurrenceFrequency === RecurrenceFrequency.YEARLY
            ? RecurrenceFrequency.YEARLY
            : RecurrenceFrequency.MONTHLY;

        // A row already in a series has its later copies: only fill the periods
        // the series doesn't cover yet, or every save with "repeat until" set
        // would add the whole run again.
        const covered = new Set<string>();
        // A row not yet in a series is a series of one: itself.
        let existingRows = 1;
        if (existing.recurringGroupId) {
          const dates = await this.transactionRepo.findDatesByRecurringGroupId(
            existing.recurringGroupId,
            userId,
          );
          dates.forEach((date) => covered.add(toUtcMonth(date)));
          existingRows = dates.length;
        }

        // If the transaction didn't have a recurringGroupId, set it now
        if (!existing.recurringGroupId) {
          await this.transactionRepo.setRecurringGroupId(id, userId, recurringGroupId);
        }

        // Period 0 is this row itself, so the copies start at period 1.
        const dates = recurrenceDates(
          { start: baseDate, end: endDate, frequency },
          { fromPeriod: 1, coveredMonths: covered, existingRows },
        );

        const transactions = dates.map((date) => ({
          userId,
          categoryId: updated.categoryId,
          creditCardId: updated.creditCardId,
          fundId: updated.fundId,
          title: updated.title,
          description: updated.description,
          amount: updated.amount,
          date,
          type: updated.type,
          // The copies are future periods, so they start PLANNED like the copies
          // create makes; re-saving a PAID row must not mark every month paid.
          status: TransactionStatus.PLANNED,
          tags: updated.tags,
          recurringGroupId,
          recurrenceFrequency: frequency,
        }));

        if (transactions.length > 0) {
          await this.transactionRepo.createMany(transactions);
        }

        return {
          ...updated.toPlain(),
          recurringGroupId,
          newTransactionsCount: transactions.length,
        };
      }

      return updated.toPlain();
    });
  }
}
