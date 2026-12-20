import { Module } from "@nestjs/common";
import { INSTALLMENT_PURCHASE_REPOSITORY } from "./domain/repositories/installment-purchase.repository.interface";
import { INSTALLMENT_TRANSACTION_REPOSITORY } from "./domain/repositories/installment-transaction.repository.interface";
import { PrismaInstallmentPurchaseRepository } from "./infrastructure/repositories/prisma-installment-purchase.repository";
import { PrismaInstallmentTransactionRepository } from "./infrastructure/repositories/prisma-installment-transaction.repository";
import { ListInstallmentPurchasesUseCase } from "./application/queries/list-installment-purchases.use-case";
import { CreateInstallmentPurchaseUseCase } from "./application/commands/create-installment-purchase.use-case";
import { UpdateInstallmentPurchaseUseCase } from "./application/commands/update-installment-purchase.use-case";
import { DeleteInstallmentPurchaseUseCase } from "./application/commands/delete-installment-purchase.use-case";
import { ConfirmInstallmentPurchaseUseCase } from "./application/commands/confirm-installment-purchase.use-case";
import { BulkUpdateInstallmentTransactionsUseCase } from "./application/commands/bulk-update-installment-transactions.use-case";
import { BulkDeleteInstallmentTransactionsUseCase } from "./application/commands/bulk-delete-installment-transactions.use-case";
import { RescheduleInstallmentPurchaseUseCase } from "./application/commands/reschedule-installment-purchase.use-case";
import { InstallmentsController } from "./presentation/controllers/installments.controller";
import { OwnershipModule } from "../../infrastructure/ownership/ownership.module";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";

@Module({
  controllers: [InstallmentsController],
  imports: [OwnershipModule, UnitOfWorkModule],
  providers: [
    { provide: INSTALLMENT_PURCHASE_REPOSITORY, useClass: PrismaInstallmentPurchaseRepository },
    {
      provide: INSTALLMENT_TRANSACTION_REPOSITORY,
      useClass: PrismaInstallmentTransactionRepository,
    },
    ListInstallmentPurchasesUseCase,
    CreateInstallmentPurchaseUseCase,
    UpdateInstallmentPurchaseUseCase,
    DeleteInstallmentPurchaseUseCase,
    ConfirmInstallmentPurchaseUseCase,
    BulkUpdateInstallmentTransactionsUseCase,
    BulkDeleteInstallmentTransactionsUseCase,
    RescheduleInstallmentPurchaseUseCase,
  ],
  // The repositories are exported for the transactions module: editing one
  // parcela has to respect its purchase and keep the purchase's total in sync.
  exports: [
    INSTALLMENT_PURCHASE_REPOSITORY,
    INSTALLMENT_TRANSACTION_REPOSITORY,
    DeleteInstallmentPurchaseUseCase,
  ],
})
export class InstallmentsModule {}
