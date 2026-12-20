import { Module } from "@nestjs/common";
import { BUDGET_GROUP_REPOSITORY } from "./domain/repositories/budget-group.repository.interface";
import { PrismaBudgetGroupRepository } from "./infrastructure/repositories/prisma-budget-group.repository";
import { ListBudgetGroupsUseCase } from "./application/queries/list-budget-groups.use-case";
import { CreateBudgetGroupUseCase } from "./application/commands/create-budget-group.use-case";
import { UpdateBudgetGroupUseCase } from "./application/commands/update-budget-group.use-case";
import { DeleteBudgetGroupUseCase } from "./application/commands/delete-budget-group.use-case";
import { AssignCategoriesUseCase } from "./application/commands/assign-categories.use-case";
import { AssignInvestmentsUseCase } from "./application/commands/assign-investments.use-case";
import { AssignFundsUseCase } from "./application/commands/assign-funds.use-case";
import { ListBudgetGroupMonthlyTargetsUseCase } from "./application/queries/list-budget-group-monthly-targets.use-case";
import { SetBudgetGroupMonthlyTargetUseCase } from "./application/commands/set-budget-group-monthly-target.use-case";
import { DeleteBudgetGroupMonthlyTargetUseCase } from "./application/commands/delete-budget-group-monthly-target.use-case";
import { BudgetGroupsController } from "./presentation/controllers/budget-groups.controller";
import { OwnershipModule } from "../../infrastructure/ownership/ownership.module";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";

@Module({
  controllers: [BudgetGroupsController],
  imports: [OwnershipModule, UnitOfWorkModule],
  providers: [
    { provide: BUDGET_GROUP_REPOSITORY, useClass: PrismaBudgetGroupRepository },
    ListBudgetGroupsUseCase,
    CreateBudgetGroupUseCase,
    UpdateBudgetGroupUseCase,
    DeleteBudgetGroupUseCase,
    AssignCategoriesUseCase,
    AssignInvestmentsUseCase,
    AssignFundsUseCase,
    ListBudgetGroupMonthlyTargetsUseCase,
    SetBudgetGroupMonthlyTargetUseCase,
    DeleteBudgetGroupMonthlyTargetUseCase,
  ],
})
export class BudgetGroupsModule {}
