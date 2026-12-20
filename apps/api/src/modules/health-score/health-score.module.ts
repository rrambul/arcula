import { Module } from "@nestjs/common";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";
import { AiModule } from "../../infrastructure/ai/ai.module";
import { SummaryModule } from "../summary/summary.module";
import { HealthScoreController } from "./presentation/controllers/health-score.controller";
import { HEALTH_SCORE_DAO } from "./application/daos/health-score.dao.interface";
import { PrismaHealthScoreDao } from "./infrastructure/daos/prisma-health-score.dao";
import { GetHealthScoreUseCase } from "./application/queries/get-health-score.use-case";

@Module({
  imports: [UnitOfWorkModule, AiModule, SummaryModule],
  controllers: [HealthScoreController],
  providers: [{ provide: HEALTH_SCORE_DAO, useClass: PrismaHealthScoreDao }, GetHealthScoreUseCase],
})
export class HealthScoreModule {}
