import { Module } from "@nestjs/common";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";
import { CommitmentsController } from "./presentation/controllers/commitments.controller";
import { INCOME_COMMITMENT_DAO } from "./application/daos/income-commitment.dao.interface";
import { PrismaIncomeCommitmentDao } from "./infrastructure/daos/prisma-income-commitment.dao";
import { GetIncomeCommitmentUseCase } from "./application/queries/get-income-commitment.use-case";

@Module({
  controllers: [CommitmentsController],
  imports: [UnitOfWorkModule],
  providers: [
    { provide: INCOME_COMMITMENT_DAO, useClass: PrismaIncomeCommitmentDao },
    GetIncomeCommitmentUseCase,
  ],
})
export class CommitmentsModule {}
