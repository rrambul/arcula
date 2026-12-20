import { Controller, Get, Query, BadRequestException } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { normalizeLocale } from "../../../../infrastructure/i18n/locale";
import { GetCashflowForecastUseCase } from "../../application/queries/get-cashflow-forecast.use-case";

@Controller("cashflow-forecast")
export class CashflowController {
  constructor(private readonly getCashflowForecast: GetCashflowForecastUseCase) {}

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
    return this.getCashflowForecast.execute(userId, month, normalizeLocale(locale));
  }
}
