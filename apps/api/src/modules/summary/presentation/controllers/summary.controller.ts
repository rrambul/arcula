import { Controller, Get, Query, BadRequestException } from "@nestjs/common";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { GetMonthlySummaryUseCase } from "../../application/queries/get-monthly-summary.use-case";
import { GetTrendSummaryUseCase } from "../../application/queries/get-trend-summary.use-case";

@Controller("summary")
export class SummaryController {
  constructor(
    private readonly getMonthlySummary: GetMonthlySummaryUseCase,
    private readonly getTrendSummary: GetTrendSummaryUseCase,
  ) {}

  @Get()
  async getSummary(@CurrentUserId() userId: string, @Query("month") month: string) {
    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      throw new BadRequestException("Query parameter 'month' is required in YYYY-MM format");
    }
    return this.getMonthlySummary.execute(userId, month);
  }

  @Get("trend")
  async getTrend(@CurrentUserId() userId: string, @Query("months") months?: string) {
    const count = months ? parseInt(months, 10) : 6;
    if (isNaN(count) || count < 1 || count > 24) {
      throw new BadRequestException("Query parameter 'months' must be between 1 and 24");
    }
    return this.getTrendSummary.execute(userId, count);
  }
}
