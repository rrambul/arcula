import { Inject, Injectable } from "@nestjs/common";
import {
  getMonthRange,
  toMonthString,
  addMonths,
  parseMonthString,
  groupByUtcMonth,
} from "@arcula/shared-utils";
import { TREND_SUMMARY_DAO, type ITrendSummaryDao } from "../daos/trend-summary.dao.interface";
import { tallyTrendMonth, type MonthTrendItem } from "../trend-aggregation";

export type { MonthTrendItem } from "../trend-aggregation";

@Injectable()
export class GetTrendSummaryUseCase {
  constructor(
    @Inject(TREND_SUMMARY_DAO)
    private readonly dao: ITrendSummaryDao,
  ) {}

  async execute(userId: string, months: number = 6): Promise<MonthTrendItem[]> {
    const now = new Date();
    // Derive the label locally and re-parse it for the range so both come from
    // the same reading of the clock: the old code stepped from today's date and
    // then read the result in UTC while toMonthString reads it locally, drifting
    // a month at either end. Anchoring on day 1 is belt-and-braces now that
    // addMonths clamps short months — any day yields the same sequence — but it
    // keeps the result independent of the time of day.
    const baseDate = new Date(now.getFullYear(), now.getMonth(), 1);
    const slots = Array.from({ length: months }, (_, i) => {
      const month = toMonthString(addMonths(baseDate, i));
      const { year, month: m } = parseMonthString(month);
      return { month, range: getMonthRange(year, m) };
    });

    const first = slots[0];
    const last = slots[slots.length - 1];
    if (!first || !last) return [];

    // The slots are contiguous months, so read each table once over the whole
    // window and bucket the rows by month here (was three queries per month).
    const horizon = { start: first.range.start, end: last.range.end };
    const [transactions, investments, aportes, linked] = await Promise.all([
      // Income and expenses leave out the transactions an investment, an
      // aporte, a resgate or a goal deposit wrote: the investments are
      // their own series below, and the chart sets them side by side.
      this.dao.listUnlinkedTransactions(userId, horizon),
      this.dao.listInvestmentsStarted(userId, horizon),
      this.dao.listAportes(userId, horizon),
      // The transactions those wrote: what they moved out of the account, so
      // the trend's month can say what the monthly summary's balance says.
      this.dao.listLinkedTransactions(userId, horizon),
    ]);

    // Dates are date-only (UTC midnight), so bucket them in UTC, the same way
    // getMonthRange builds each slot's window.
    const transactionsByMonth = groupByUtcMonth(transactions);
    const investmentsByMonth = groupByUtcMonth(investments);
    const aportesByMonth = groupByUtcMonth(aportes);
    const linkedByMonth = groupByUtcMonth(linked);

    return slots.map(({ month }) =>
      tallyTrendMonth(month, {
        transactions: transactionsByMonth.get(month) ?? [],
        investments: investmentsByMonth.get(month) ?? [],
        aportes: aportesByMonth.get(month) ?? [],
        linked: linkedByMonth.get(month) ?? [],
      }),
    );
  }
}
