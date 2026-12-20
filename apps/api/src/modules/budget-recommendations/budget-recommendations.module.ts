import { Module } from "@nestjs/common";
import { AiModule } from "../../infrastructure/ai/ai.module";
import { SummaryModule } from "../summary/summary.module";
import { BudgetRecommendationsController } from "./presentation/controllers/budget-recommendations.controller";
import { GetBudgetRecommendationsUseCase } from "./application/queries/get-budget-recommendations.use-case";

@Module({
  imports: [AiModule, SummaryModule],
  controllers: [BudgetRecommendationsController],
  providers: [GetBudgetRecommendationsUseCase],
})
export class BudgetRecommendationsModule {}
