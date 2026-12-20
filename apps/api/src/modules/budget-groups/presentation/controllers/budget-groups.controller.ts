import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
  BadRequestException,
} from "@nestjs/common";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { ZodValidationPipe } from "../../../../infrastructure/pipes/zod-validation.pipe";
import {
  createBudgetGroupSchema,
  updateBudgetGroupSchema,
  assignCategoriesSchema,
  assignInvestmentsSchema,
  assignFundsSchema,
  setBudgetGroupMonthlyTargetSchema,
  type CreateBudgetGroupInput,
  type UpdateBudgetGroupInput,
  type AssignCategoriesInput,
  type AssignInvestmentsInput,
  type AssignFundsInput,
  type SetBudgetGroupMonthlyTargetInput,
  MONTH_REGEX,
} from "@arcula/shared-validators";
import { ListBudgetGroupsUseCase } from "../../application/queries/list-budget-groups.use-case";
import { CreateBudgetGroupUseCase } from "../../application/commands/create-budget-group.use-case";
import { UpdateBudgetGroupUseCase } from "../../application/commands/update-budget-group.use-case";
import { DeleteBudgetGroupUseCase } from "../../application/commands/delete-budget-group.use-case";
import { AssignCategoriesUseCase } from "../../application/commands/assign-categories.use-case";
import { AssignInvestmentsUseCase } from "../../application/commands/assign-investments.use-case";
import { AssignFundsUseCase } from "../../application/commands/assign-funds.use-case";
import { ListBudgetGroupMonthlyTargetsUseCase } from "../../application/queries/list-budget-group-monthly-targets.use-case";
import { SetBudgetGroupMonthlyTargetUseCase } from "../../application/commands/set-budget-group-monthly-target.use-case";
import { DeleteBudgetGroupMonthlyTargetUseCase } from "../../application/commands/delete-budget-group-monthly-target.use-case";

@Controller("budget-groups")
export class BudgetGroupsController {
  constructor(
    private readonly listBudgetGroups: ListBudgetGroupsUseCase,
    private readonly createBudgetGroup: CreateBudgetGroupUseCase,
    private readonly updateBudgetGroup: UpdateBudgetGroupUseCase,
    private readonly deleteBudgetGroup: DeleteBudgetGroupUseCase,
    private readonly assignCategories: AssignCategoriesUseCase,
    private readonly assignInvestments: AssignInvestmentsUseCase,
    private readonly assignFunds: AssignFundsUseCase,
    private readonly listMonthlyTargets: ListBudgetGroupMonthlyTargetsUseCase,
    private readonly setMonthlyTarget: SetBudgetGroupMonthlyTargetUseCase,
    private readonly deleteMonthlyTarget: DeleteBudgetGroupMonthlyTargetUseCase,
  ) {}

  @Get()
  findAll(@CurrentUserId() userId: string) {
    return this.listBudgetGroups.execute(userId);
  }

  // Static path — declared before any ":id" GET route to avoid param clashes.
  @Get("monthly-targets")
  monthlyTargets(@CurrentUserId() userId: string, @Query("month") month: string) {
    if (!month || !MONTH_REGEX.test(month)) {
      throw new BadRequestException("Query parameter 'month' is required in YYYY-MM format");
    }
    return this.listMonthlyTargets.execute(userId, month);
  }

  @Post()
  create(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(createBudgetGroupSchema)) body: CreateBudgetGroupInput,
  ) {
    return this.createBudgetGroup.execute(userId, body);
  }

  @Patch(":id")
  update(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateBudgetGroupSchema)) body: UpdateBudgetGroupInput,
  ) {
    return this.updateBudgetGroup.execute(id, userId, body);
  }

  @Delete(":id")
  remove(@CurrentUserId() userId: string, @Param("id", ParseUUIDPipe) id: string) {
    return this.deleteBudgetGroup.execute(id, userId);
  }

  @Patch(":id/categories")
  categories(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(assignCategoriesSchema)) body: AssignCategoriesInput,
  ) {
    return this.assignCategories.execute(id, userId, body);
  }

  @Patch(":id/investments")
  investments(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(assignInvestmentsSchema)) body: AssignInvestmentsInput,
  ) {
    return this.assignInvestments.execute(id, userId, body);
  }

  @Patch(":id/funds")
  funds(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(assignFundsSchema)) body: AssignFundsInput,
  ) {
    return this.assignFunds.execute(id, userId, body);
  }

  @Patch(":id/monthly-target")
  setTarget(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(setBudgetGroupMonthlyTargetSchema))
    body: SetBudgetGroupMonthlyTargetInput,
  ) {
    return this.setMonthlyTarget.execute(id, userId, body);
  }

  @Delete(":id/monthly-target")
  resetTarget(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("month") month: string,
  ) {
    if (!month || !MONTH_REGEX.test(month)) {
      throw new BadRequestException("Query parameter 'month' is required in YYYY-MM format");
    }
    return this.deleteMonthlyTarget.execute(id, userId, month);
  }
}
