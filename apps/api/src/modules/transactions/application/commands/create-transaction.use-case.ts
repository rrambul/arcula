import { Inject, Injectable } from "@nestjs/common";
import { randomUUID } from "crypto";
import type { CreateTransactionInput } from "@arcula/shared-validators";
import { RecurrenceFrequency, TransactionStatus } from "@arcula/shared-types";
import {
  TRANSACTION_REPOSITORY,
  type ITransactionRepository,
} from "../../domain/repositories/transaction.repository.interface";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";
import { recurrenceDates } from "../recurrence";

@Injectable()
export class CreateTransactionUseCase {
  constructor(
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactionRepo: ITransactionRepository,
    private readonly ownedRefs: OwnedRefsService,
  ) {}

  async execute(userId: string, input: CreateTransactionInput) {
    // Every reference the client sent has to be the caller's own before it is
    // stored on any of the rows below (single or recurring).
    await Promise.all([
      this.ownedRefs.assertCategory(userId, input.categoryId),
      this.ownedRefs.assertCreditCard(userId, input.creditCardId),
      this.ownedRefs.assertFund(userId, input.fundId),
    ]);

    const { recurrenceEndDate, recurrenceFrequency, ...txData } = input;

    if (recurrenceEndDate) {
      const frequency = recurrenceFrequency ?? RecurrenceFrequency.MONTHLY;
      const recurringGroupId = randomUUID();
      // The series holds this row too: period 0 is its own date.
      const dates = recurrenceDates(
        { start: new Date(txData.date), end: new Date(recurrenceEndDate), frequency },
        { fromPeriod: 0 },
      );

      // Only the first occurrence keeps the user-selected status. Future
      // occurrences haven't happened yet, so they are always PLANNED —
      // otherwise a "paid" recurring expense would mark every future month
      // as already paid.
      const transactions = dates.map((date, index) => ({
        userId,
        categoryId: txData.categoryId,
        creditCardId: txData.creditCardId ?? null,
        fundId: txData.fundId ?? null,
        title: txData.title,
        description: txData.description ?? null,
        amount: txData.amount,
        date,
        type: txData.type,
        status: index === 0 ? txData.status : TransactionStatus.PLANNED,
        tags: txData.tags ?? [],
        recurringGroupId,
        recurrenceFrequency: frequency,
      }));

      await this.transactionRepo.createMany(transactions);
      return { recurringGroupId, count: transactions.length };
    }

    const transaction = await this.transactionRepo.create({
      userId,
      categoryId: txData.categoryId,
      creditCardId: txData.creditCardId ?? null,
      fundId: txData.fundId ?? null,
      title: txData.title,
      description: txData.description ?? null,
      amount: txData.amount,
      date: txData.date,
      type: txData.type,
      status: txData.status,
      tags: txData.tags ?? [],
    });
    return transaction.toPlain();
  }
}
