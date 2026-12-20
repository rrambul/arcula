import { Module } from "@nestjs/common";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";
import { SummaryController } from "./presentation/controllers/summary.controller";
import { MONTHLY_SUMMARY_DAO } from "./application/daos/monthly-summary.dao.interface";
import { TREND_SUMMARY_DAO } from "./application/daos/trend-summary.dao.interface";
import { PrismaMonthlySummaryDao } from "./infrastructure/daos/prisma-monthly-summary.dao";
import { PrismaTrendSummaryDao } from "./infrastructure/daos/prisma-trend-summary.dao";
import { GetMonthlySummaryUseCase } from "./application/queries/get-monthly-summary.use-case";
import { GetTrendSummaryUseCase } from "./application/queries/get-trend-summary.use-case";

@Module({
  controllers: [SummaryController],
  imports: [UnitOfWorkModule],
  providers: [
    { provide: MONTHLY_SUMMARY_DAO, useClass: PrismaMonthlySummaryDao },
    { provide: TREND_SUMMARY_DAO, useClass: PrismaTrendSummaryDao },
    GetMonthlySummaryUseCase,
    GetTrendSummaryUseCase,
  ],
  exports: [GetMonthlySummaryUseCase, GetTrendSummaryUseCase],
})
export class SummaryModule {}
