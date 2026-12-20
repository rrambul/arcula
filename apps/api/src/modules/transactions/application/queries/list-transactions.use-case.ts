import { Inject, Injectable } from "@nestjs/common";
import type { TransactionQuery } from "@arcula/shared-validators";
import {
  TRANSACTION_REPOSITORY,
  type ITransactionRepository,
} from "../../domain/repositories/transaction.repository.interface";

@Injectable()
export class ListTransactionsUseCase {
  constructor(
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactionRepo: ITransactionRepository,
  ) {}

  async execute(userId: string, query: TransactionQuery) {
    const transactions = await this.transactionRepo.findAll({
      userId,
      month: query.month,
      type: query.type,
      categoryId: query.categoryId,
      status: query.status,
      fundId: query.fundId,
    });
    return transactions.map((t) => t.toPlain());
  }
}
