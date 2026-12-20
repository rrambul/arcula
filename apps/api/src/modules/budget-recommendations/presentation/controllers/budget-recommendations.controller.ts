import { Controller, Get, Query, BadRequestException } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { normalizeLocale } from "../../../../infrastructure/i18n/locale";
import { GetBudgetRecommendationsUseCase } from "../../application/queries/get-budget-recommendations.use-case";

@Controller("budget-recommendations")
export class BudgetRecommendationsController {
  constructor(private readonly getBudgetRecommendations: GetBudgetRecommendationsUseCase) {}

  @Get()
  @Throttle({ medium: { limit: 30, ttl: 60_000 } })
  async get(
    @CurrentUserId() userId: string,
    @Query("month") month: string,
    @Query("locale") locale?: string,
  ) {
    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      throw new BadRequestException("Query parameter 'month' is required in YYYY-MM format");
    }
    return this.getBudgetRecommendations.execute(userId, month, normalizeLocale(locale));
  }
}
