import { Module } from "@nestjs/common";
import { AiModule } from "../../infrastructure/ai/ai.module";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";
import { AnomaliesController } from "./presentation/controllers/anomalies.controller";
import { ANOMALY_DAO } from "./application/daos/anomaly.dao.interface";
import { PrismaAnomalyDao } from "./infrastructure/daos/prisma-anomaly.dao";
import { DetectAnomaliesUseCase } from "./application/queries/detect-anomalies.use-case";

@Module({
  imports: [AiModule, UnitOfWorkModule],
  controllers: [AnomaliesController],
  providers: [{ provide: ANOMALY_DAO, useClass: PrismaAnomalyDao }, DetectAnomaliesUseCase],
})
export class AnomaliesModule {}
