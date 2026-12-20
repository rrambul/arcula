import { Module } from "@nestjs/common";
import { INVESTMENT_REPOSITORY } from "./domain/repositories/investment.repository.interface";
import { PrismaInvestmentRepository } from "./infrastructure/repositories/prisma-investment.repository";
import { ListInvestmentsUseCase } from "./application/queries/list-investments.use-case";
import { GetInvestmentSummaryUseCase } from "./application/queries/get-investment-summary.use-case";
import { CreateInvestmentUseCase } from "./application/commands/create-investment.use-case";
import { UpdateInvestmentUseCase } from "./application/commands/update-investment.use-case";
import { DeleteInvestmentUseCase } from "./application/commands/delete-investment.use-case";
import { AddMovementUseCase } from "./application/commands/add-movement.use-case";
import { UpdateMovementUseCase } from "./application/commands/update-movement.use-case";
import { DeleteMovementUseCase } from "./application/commands/delete-movement.use-case";
import { BcbCdiService } from "./infrastructure/services/bcb-cdi.service";
import { InvestmentsController } from "./presentation/controllers/investments.controller";
import { LedgerModule } from "../../infrastructure/ledger/ledger.module";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";

@Module({
  controllers: [InvestmentsController],
  imports: [LedgerModule, UnitOfWorkModule],
  providers: [
    { provide: INVESTMENT_REPOSITORY, useClass: PrismaInvestmentRepository },
    BcbCdiService,
    ListInvestmentsUseCase,
    GetInvestmentSummaryUseCase,
    CreateInvestmentUseCase,
    UpdateInvestmentUseCase,
    DeleteInvestmentUseCase,
    AddMovementUseCase,
    UpdateMovementUseCase,
    DeleteMovementUseCase,
  ],
})
export class InvestmentsModule {}
