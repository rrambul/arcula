import { Module } from "@nestjs/common";
import { AiModule } from "../../infrastructure/ai/ai.module";
import { OwnershipModule } from "../../infrastructure/ownership/ownership.module";
import { CategoriesModule } from "../categories/categories.module";
import { CreditCardsModule } from "../credit-cards/credit-cards.module";
import { InstallmentsModule } from "../installments/installments.module";
import { TransactionsModule } from "../transactions/transactions.module";
import { ImportController } from "./presentation/controllers/import.controller";
import { IMPORT_PREVIEW_DAO } from "./application/daos/import-preview.dao.interface";
import { PrismaImportPreviewDao } from "./infrastructure/daos/prisma-import-preview.dao";
import { PreviewImportUseCase } from "./application/commands/preview-import.use-case";
import { CommitImportUseCase } from "./application/commands/commit-import.use-case";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";

@Module({
  // The repositories come from the modules that own them, so the commit writes
  // through the same bindings as the rest of the app.
  imports: [
    AiModule,
    OwnershipModule,
    UnitOfWorkModule,
    CategoriesModule,
    CreditCardsModule,
    InstallmentsModule,
    TransactionsModule,
  ],
  controllers: [ImportController],
  providers: [
    { provide: IMPORT_PREVIEW_DAO, useClass: PrismaImportPreviewDao },
    PreviewImportUseCase,
    CommitImportUseCase,
  ],
})
export class ImportModule {}
