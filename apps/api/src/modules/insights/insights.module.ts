import { Module } from "@nestjs/common";
import { AiModule } from "../../infrastructure/ai/ai.module";
import { SummaryModule } from "../summary/summary.module";
import { InsightsController } from "./presentation/controllers/insights.controller";
import { GetSpendingInsightsUseCase } from "./application/queries/get-spending-insights.use-case";

@Module({
  imports: [AiModule, SummaryModule],
  controllers: [InsightsController],
  providers: [GetSpendingInsightsUseCase],
})
export class InsightsModule {}
