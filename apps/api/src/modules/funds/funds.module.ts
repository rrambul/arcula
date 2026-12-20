import { Module } from "@nestjs/common";
import { FUND_REPOSITORY } from "./domain/repositories/fund.repository.interface";
import { FUND_SUMMARY_DAO } from "./application/daos/fund-summary.dao.interface";
import { PrismaFundRepository } from "./infrastructure/repositories/prisma-fund.repository";
import { PrismaFundSummaryDao } from "./infrastructure/daos/prisma-fund-summary.dao";
import { ListFundsUseCase } from "./application/queries/list-funds.use-case";
import { GetFundSummaryUseCase } from "./application/queries/get-fund-summary.use-case";
import { CreateFundUseCase } from "./application/commands/create-fund.use-case";
import { UpdateFundUseCase } from "./application/commands/update-fund.use-case";
import { DeleteFundUseCase } from "./application/commands/delete-fund.use-case";
import { AddContributionUseCase } from "./application/commands/add-contribution.use-case";
import { FundsController } from "./presentation/controllers/funds.controller";
import { OwnershipModule } from "../../infrastructure/ownership/ownership.module";
import { LedgerModule } from "../../infrastructure/ledger/ledger.module";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";

@Module({
  controllers: [FundsController],
  imports: [OwnershipModule, LedgerModule, UnitOfWorkModule],
  providers: [
    { provide: FUND_REPOSITORY, useClass: PrismaFundRepository },
    { provide: FUND_SUMMARY_DAO, useClass: PrismaFundSummaryDao },
    ListFundsUseCase,
    GetFundSummaryUseCase,
    CreateFundUseCase,
    UpdateFundUseCase,
    DeleteFundUseCase,
    AddContributionUseCase,
  ],
  exports: [CreateFundUseCase],
})
export class FundsModule {}
