import { Inject, Injectable } from "@nestjs/common";
import { TransactionStatus } from "@arcula/shared-types";
import type { BulkUpdateTransactionStatusInput } from "@arcula/shared-validators";
import {
  TRANSACTION_REPOSITORY,
  type ITransactionRepository,
  type TransactionStatusGroup,
} from "../../domain/repositories/transaction.repository.interface";
import { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";

/**
 * Sets the status of many transactions in one request — paying a card bill
 * settles every unpaid charge on the card together. Sending one PATCH per row
 * tripped the rate limit as soon as a bill had more than ten charges.
 *
 * Rows are grouped by target status so the whole batch is a handful of
 * updateMany calls in one database transaction. A parcela of a planned
 * installment purchase is never marked PAID: nothing on a purchase the user
 * hasn't made yet is ever paid, so those rows are left as they are.
 *
 * Any id that is not one of the caller's transactions (unknown, or another
 * user's) makes the whole request a 404, as on every other endpoint.
 */
@Injectable()
export class BulkUpdateTransactionStatusUseCase {
  constructor(
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactionRepo: ITransactionRepository,
    private readonly ownedRefs: OwnedRefsService,
  ) {}

  async execute(
    userId: string,
    input: BulkUpdateTransactionStatusInput,
  ): Promise<{ updated: number }> {
    await this.ownedRefs.assertTransactions(
      userId,
      input.items.map((item) => item.id),
    );

    // The last status for a repeated id wins, so an id is never in two groups.
    const statusById = new Map<string, TransactionStatus>();
    for (const item of input.items) statusById.set(item.id, item.status);

    const idsByStatus = new Map<TransactionStatus, string[]>();
    for (const [id, status] of statusById) {
      const ids = idsByStatus.get(status) ?? [];
      ids.push(id);
      idsByStatus.set(status, ids);
    }

    const groups: TransactionStatusGroup[] = [...idsByStatus].map(([status, ids]) => ({
      status,
      ids,
      skipPlannedInstallments: status === TransactionStatus.PAID,
    }));

    const updated = await this.transactionRepo.updateStatusMany(userId, groups);
    return { updated };
  }
}
