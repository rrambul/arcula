import { MONTH_REGEX } from "@arcula/shared-validators";
import { Controller, Get, Query, BadRequestException } from "@nestjs/common";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { GetIncomeCommitmentUseCase } from "../../application/queries/get-income-commitment.use-case";

@Controller("commitments")
export class CommitmentsController {
  constructor(private readonly getIncomeCommitment: GetIncomeCommitmentUseCase) {}

  @Get()
  async get(
    @CurrentUserId() userId: string,
    @Query("from") from: string,
    @Query("months") months?: string,
  ) {
    if (!from || !MONTH_REGEX.test(from)) {
      throw new BadRequestException("Query parameter 'from' is required in YYYY-MM format");
    }

    let monthCount = 6;
    if (months !== undefined) {
      const parsed = Number(months);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 12) {
        throw new BadRequestException(
          "Query parameter 'months' must be an integer between 1 and 12",
        );
      }
      monthCount = parsed;
    }

    return this.getIncomeCommitment.execute(userId, from, monthCount);
  }
}
