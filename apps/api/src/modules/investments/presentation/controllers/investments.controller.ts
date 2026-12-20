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
import { normalizeLocale } from "../../../../infrastructure/i18n/locale";
import {
  createInvestmentSchema,
  updateInvestmentSchema,
  createContributionSchema,
  createMovementSchema,
  updateMovementSchema,
  type CreateInvestmentInput,
  type UpdateInvestmentInput,
  type CreateContributionInput,
  type CreateMovementInput,
  type UpdateMovementInput,
  MONTH_REGEX,
} from "@arcula/shared-validators";
import { MovementType } from "@arcula/shared-types";
import { ListInvestmentsUseCase } from "../../application/queries/list-investments.use-case";
import { GetInvestmentSummaryUseCase } from "../../application/queries/get-investment-summary.use-case";
import { CreateInvestmentUseCase } from "../../application/commands/create-investment.use-case";
import { UpdateInvestmentUseCase } from "../../application/commands/update-investment.use-case";
import { DeleteInvestmentUseCase } from "../../application/commands/delete-investment.use-case";
import { AddMovementUseCase } from "../../application/commands/add-movement.use-case";
import { UpdateMovementUseCase } from "../../application/commands/update-movement.use-case";
import { DeleteMovementUseCase } from "../../application/commands/delete-movement.use-case";

@Controller("investments")
export class InvestmentsController {
  constructor(
    private readonly listInvestments: ListInvestmentsUseCase,
    private readonly getInvestmentSummary: GetInvestmentSummaryUseCase,
    private readonly createInvestment: CreateInvestmentUseCase,
    private readonly updateInvestment: UpdateInvestmentUseCase,
    private readonly deleteInvestment: DeleteInvestmentUseCase,
    private readonly addMovement: AddMovementUseCase,
    private readonly updateMovement: UpdateMovementUseCase,
    private readonly deleteMovement: DeleteMovementUseCase,
  ) {}

  @Get()
  findAll(@CurrentUserId() userId: string) {
    return this.listInvestments.execute(userId);
  }

  @Get("summary")
  async getSummary(@CurrentUserId() userId: string, @Query("month") month: string) {
    if (!month || !MONTH_REGEX.test(month)) {
      throw new BadRequestException("Query parameter 'month' is required in YYYY-MM format");
    }
    return this.getInvestmentSummary.execute(userId, month);
  }

  // `?locale=` only names the language of the "Investments" category the
  // linked transaction is filed under, the first time it has to be created.
  @Post()
  create(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(createInvestmentSchema)) body: CreateInvestmentInput,
    @Query("locale") locale?: string,
  ) {
    return this.createInvestment.execute(userId, body, normalizeLocale(locale));
  }

  @Post(":id/movements")
  addInvestmentMovement(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createMovementSchema)) body: CreateMovementInput,
    @Query("locale") locale?: string,
  ) {
    return this.addMovement.execute(id, userId, body, normalizeLocale(locale));
  }

  // Back-compat: the mobile client posts contributions — always an aporte.
  @Post(":id/contributions")
  addContribution(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createContributionSchema)) body: CreateContributionInput,
    @Query("locale") locale?: string,
  ) {
    return this.addMovement.execute(
      id,
      userId,
      { ...body, type: MovementType.APORTE, recordTransaction: true },
      normalizeLocale(locale),
    );
  }

  @Patch(":id/movements/:movementId")
  updateInvestmentMovement(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) investmentId: string,
    @Param("movementId", ParseUUIDPipe) movementId: string,
    @Body(new ZodValidationPipe(updateMovementSchema)) body: UpdateMovementInput,
    @Query("locale") locale?: string,
  ) {
    return this.updateMovement.execute(
      investmentId,
      movementId,
      userId,
      body,
      normalizeLocale(locale),
    );
  }

  @Delete(":id/movements/:movementId")
  removeInvestmentMovement(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) investmentId: string,
    @Param("movementId", ParseUUIDPipe) movementId: string,
  ) {
    return this.deleteMovement.execute(investmentId, movementId, userId);
  }

  @Patch(":id")
  update(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateInvestmentSchema)) body: UpdateInvestmentInput,
  ) {
    return this.updateInvestment.execute(id, userId, body);
  }

  @Delete(":id")
  remove(@CurrentUserId() userId: string, @Param("id", ParseUUIDPipe) id: string) {
    return this.deleteInvestment.execute(id, userId);
  }
}
