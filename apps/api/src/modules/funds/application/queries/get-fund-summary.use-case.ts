import { Inject, Injectable } from "@nestjs/common";
import { getMonthRange, parseMonthString } from "@arcula/shared-utils";
import { FUND_SUMMARY_DAO, type IFundSummaryDao } from "../daos/fund-summary.dao.interface";

export interface FundSummaryResult {
  month: string;
  totalActive: number;
  totalPlanned: number;
  totalAllPlanned: number;
  totalSpent: number;
  remaining: number;
  activeCount: number;
  plannedCount: number;
  allPlannedCount: number;
}

@Injectable()
export class GetFundSummaryUseCase {
  constructor(
    @Inject(FUND_SUMMARY_DAO)
    private readonly dao: IFundSummaryDao,
  ) {}

  async execute(userId: string, month: string): Promise<FundSummaryResult> {
    const { year, month: m } = parseMonthString(month);
    const { start, end } = getMonthRange(year, m);

    const totals = await this.dao.getMonthTotals(userId, { start, end });

    return {
      month,
      totalActive: Math.round(totals.totalActive * 100) / 100,
      totalPlanned: Math.round(totals.totalPlanned * 100) / 100,
      totalAllPlanned: Math.round(totals.totalAllPlanned * 100) / 100,
      totalSpent: Math.round(totals.totalSpent * 100) / 100,
      remaining: Math.round((totals.totalActive - totals.totalSpent) * 100) / 100,
      activeCount: totals.activeCount,
      plannedCount: totals.plannedCount,
      allPlannedCount: totals.allPlannedCount,
    };
  }
}
