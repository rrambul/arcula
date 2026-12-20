import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  TRANSACTION_REPOSITORY,
  type ITransactionRepository,
} from "../../domain/repositories/transaction.repository.interface";

@Injectable()
export class DeleteRecurringGroupUseCase {
  constructor(
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactionRepo: ITransactionRepository,
  ) {}

  /** A series with no row of the caller's — unknown, or another user's — is a 404. */
  async execute(recurringGroupId: string, userId: string): Promise<void> {
    const deleted = await this.transactionRepo.deleteByRecurringGroupId(recurringGroupId, userId);
    if (deleted === 0) throw new NotFoundException("Recurring series not found");
  }
}
