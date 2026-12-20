import { Module } from "@nestjs/common";
import { TRANSACTION_REPOSITORY } from "./domain/repositories/transaction.repository.interface";
import { PrismaTransactionRepository } from "./infrastructure/repositories/prisma-transaction.repository";
import { TransactionsController } from "./presentation/controllers/transactions.controller";
import { ListTransactionsUseCase } from "./application/queries/list-transactions.use-case";
import { CreateTransactionUseCase } from "./application/commands/create-transaction.use-case";
import { UpdateTransactionUseCase } from "./application/commands/update-transaction.use-case";
import { DeleteTransactionUseCase } from "./application/commands/delete-transaction.use-case";
import { DeleteRecurringGroupUseCase } from "./application/commands/delete-recurring-group.use-case";
import { CopyMonthUseCase } from "./application/commands/copy-month.use-case";
import { BulkUpdateTransactionStatusUseCase } from "./application/commands/bulk-update-transaction-status.use-case";
import { InstallmentsModule } from "../installments/installments.module";
import { OwnershipModule } from "../../infrastructure/ownership/ownership.module";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";

@Module({
  controllers: [TransactionsController],
  imports: [InstallmentsModule, OwnershipModule, UnitOfWorkModule],
  providers: [
    { provide: TRANSACTION_REPOSITORY, useClass: PrismaTransactionRepository },
    ListTransactionsUseCase,
    CreateTransactionUseCase,
    UpdateTransactionUseCase,
    DeleteTransactionUseCase,
    DeleteRecurringGroupUseCase,
    CopyMonthUseCase,
    BulkUpdateTransactionStatusUseCase,
  ],
  // The write use cases are exported so the assistant's confirmed-action
  // executor reuses them rather than reaching for the repository directly,
  // keeping recurring/installment/cascade logic in one place.
  exports: [
    TRANSACTION_REPOSITORY,
    CreateTransactionUseCase,
    UpdateTransactionUseCase,
    DeleteTransactionUseCase,
  ],
})
export class TransactionsModule {}
