import { MONTH_REGEX } from "@arcula/shared-validators";
import { Controller, Get, Query, BadRequestException } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { normalizeLocale } from "../../../../infrastructure/i18n/locale";
import { GetFinancialReviewUseCase } from "../../application/queries/get-financial-review.use-case";

@Controller("review")
export class ReviewController {
  constructor(private readonly getFinancialReview: GetFinancialReviewUseCase) {}

  @Get()
  @Throttle({ short: { limit: 2, ttl: 1000 }, medium: { limit: 20, ttl: 60_000 } })
  async getReview(
    @CurrentUserId() userId: string,
    @Query("month") month: string,
    @Query("locale") locale?: string,
  ) {
    if (!month || !MONTH_REGEX.test(month)) {
      throw new BadRequestException("Query parameter 'month' is required in YYYY-MM format");
    }
    return this.getFinancialReview.execute(userId, month, normalizeLocale(locale));
  }
}
