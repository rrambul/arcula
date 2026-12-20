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
  createFundSchema,
  updateFundSchema,
  createFundContributionSchema,
  type CreateFundInput,
  type UpdateFundInput,
  type CreateFundContributionInput,
  MONTH_REGEX,
} from "@arcula/shared-validators";
import { ListFundsUseCase } from "../../application/queries/list-funds.use-case";
import { GetFundSummaryUseCase } from "../../application/queries/get-fund-summary.use-case";
import { CreateFundUseCase } from "../../application/commands/create-fund.use-case";
import { UpdateFundUseCase } from "../../application/commands/update-fund.use-case";
import { DeleteFundUseCase } from "../../application/commands/delete-fund.use-case";
import { AddContributionUseCase } from "../../application/commands/add-contribution.use-case";

@Controller("funds")
export class FundsController {
  constructor(
    private readonly listFunds: ListFundsUseCase,
    private readonly getFundSummary: GetFundSummaryUseCase,
    private readonly createFund: CreateFundUseCase,
    private readonly updateFund: UpdateFundUseCase,
    private readonly deleteFund: DeleteFundUseCase,
    private readonly addContribution: AddContributionUseCase,
  ) {}

  @Get()
  findAll(@CurrentUserId() userId: string) {
    return this.listFunds.execute(userId);
  }

  @Get("summary")
  async getSummary(@CurrentUserId() userId: string, @Query("month") month: string) {
    if (!month || !MONTH_REGEX.test(month)) {
      throw new BadRequestException("Query parameter 'month' is required in YYYY-MM format");
    }
    return this.getFundSummary.execute(userId, month);
  }

  // `?locale=` only names the language of the "Goals" category the linked
  // deposit transaction is filed under, the first time it has to be created.
  @Post()
  create(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(createFundSchema)) body: CreateFundInput,
    @Query("locale") locale?: string,
  ) {
    return this.createFund.execute(userId, body, normalizeLocale(locale));
  }

  @Post(":id/contributions")
  createContribution(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createFundContributionSchema)) body: CreateFundContributionInput,
    @Query("locale") locale?: string,
  ) {
    return this.addContribution.execute(id, userId, body, normalizeLocale(locale));
  }

  @Patch(":id")
  update(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateFundSchema)) body: UpdateFundInput,
  ) {
    return this.updateFund.execute(id, userId, body);
  }

  @Delete(":id")
  remove(@CurrentUserId() userId: string, @Param("id", ParseUUIDPipe) id: string) {
    return this.deleteFund.execute(id, userId);
  }
}
