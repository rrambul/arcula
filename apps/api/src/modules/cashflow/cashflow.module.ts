import { Module } from "@nestjs/common";
import { AiModule } from "../../infrastructure/ai/ai.module";
import { SummaryModule } from "../summary/summary.module";
import { CashflowController } from "./presentation/controllers/cashflow.controller";
import { GetCashflowForecastUseCase } from "./application/queries/get-cashflow-forecast.use-case";

@Module({
  imports: [AiModule, SummaryModule],
  controllers: [CashflowController],
  providers: [GetCashflowForecastUseCase],
})
export class CashflowModule {}
