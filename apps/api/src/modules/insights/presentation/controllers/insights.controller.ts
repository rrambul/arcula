import { MONTH_REGEX } from "@arcula/shared-validators";
import { Controller, Get, Query, BadRequestException } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { normalizeLocale } from "../../../../infrastructure/i18n/locale";
import { GetSpendingInsightsUseCase } from "../../application/queries/get-spending-insights.use-case";

@Controller("insights")
export class InsightsController {
  constructor(private readonly getSpendingInsights: GetSpendingInsightsUseCase) {}

  @Get()
  @Throttle({ medium: { limit: 30, ttl: 60_000 } })
  async getInsights(
    @CurrentUserId() userId: string,
    @Query("month") month: string,
    @Query("locale") locale?: string,
  ) {
    if (!month || !MONTH_REGEX.test(month)) {
      throw new BadRequestException("Query parameter 'month' is required in YYYY-MM format");
    }
    return this.getSpendingInsights.execute(userId, month, normalizeLocale(locale));
  }
}
