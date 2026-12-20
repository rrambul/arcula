import { Module } from "@nestjs/common";
import { AiModule } from "../../infrastructure/ai/ai.module";
import { CategoriesModule } from "../categories/categories.module";
import { ReceiptsController } from "./presentation/controllers/receipts.controller";
import { ScanReceiptUseCase } from "./application/commands/scan-receipt.use-case";

@Module({
  imports: [AiModule, CategoriesModule],
  controllers: [ReceiptsController],
  providers: [ScanReceiptUseCase],
})
export class ReceiptsModule {}
