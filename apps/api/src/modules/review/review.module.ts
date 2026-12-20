import { Module } from "@nestjs/common";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";
import { AiModule } from "../../infrastructure/ai/ai.module";
import { SummaryModule } from "../summary/summary.module";
import { ReviewController } from "./presentation/controllers/review.controller";
import { FINANCIAL_REVIEW_DAO } from "./application/daos/financial-review.dao.interface";
import { PrismaFinancialReviewDao } from "./infrastructure/daos/prisma-financial-review.dao";
import { GetFinancialReviewUseCase } from "./application/queries/get-financial-review.use-case";

@Module({
  imports: [UnitOfWorkModule, AiModule, SummaryModule],
  controllers: [ReviewController],
  providers: [
    { provide: FINANCIAL_REVIEW_DAO, useClass: PrismaFinancialReviewDao },
    GetFinancialReviewUseCase,
  ],
})
export class ReviewModule {}
