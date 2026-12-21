import { MONTH_REGEX } from "@arcula/shared-validators";
import { Controller, Get, Query, BadRequestException } from "@nestjs/common";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { GetMonthlyAllowanceUseCase } from "../../application/queries/get-monthly-allowance.use-case";

/**
 * The wishlist asks about every month it lists, so a batch form exists to keep
 * that one request. Capped at 24 months — the same horizon `/api/summary/trend`
 * allows, and past that the numbers are guesses about a year that hasn't been
 * planned yet.
 */
const MAX_MONTHS = 24;

@Controller("allowance")
export class AllowanceController {
  constructor(private readonly getMonthlyAllowance: GetMonthlyAllowanceUseCase) {}

  @Get()
  async get(
    @CurrentUserId() userId: string,
    @Query("month") month?: string,
    @Query("months") months?: string,
    @Query("margin") margin?: string,
  ) {
    const safetyMarginPct = this.parseMargin(margin);

    if (months !== undefined) {
      return {
        months: await this.getMonthlyAllowance.executeMany(
          userId,
          this.parseMonths(months),
          safetyMarginPct,
        ),
      };
    }

    if (!month || !MONTH_REGEX.test(month)) {
      throw new BadRequestException("Query parameter 'month' is required in YYYY-MM format");
    }

    return this.getMonthlyAllowance.execute(userId, month, safetyMarginPct);
  }

  private parseMonths(months: string): string[] {
    const parsed = months
      .split(",")
      .map((m) => m.trim())
      .filter((m) => m !== "");

    if (parsed.length === 0 || parsed.some((m) => !MONTH_REGEX.test(m))) {
      throw new BadRequestException(
        "Query parameter 'months' must be a comma-separated list of YYYY-MM values",
      );
    }
    if (parsed.length > MAX_MONTHS) {
      throw new BadRequestException(
        `Query parameter 'months' accepts at most ${MAX_MONTHS} months`,
      );
    }

    // A repeated month would do the same work twice and answer it twice.
    return Array.from(new Set(parsed));
  }

  private parseMargin(margin?: string): number {
    if (margin === undefined) return 0;
    const parsed = Number(margin);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 50) {
      throw new BadRequestException("Query parameter 'margin' must be a number between 0 and 50");
    }
    return parsed;
  }
}
