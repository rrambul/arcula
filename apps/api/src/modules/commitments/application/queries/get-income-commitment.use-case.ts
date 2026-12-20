import { Inject, Injectable } from "@nestjs/common";
import {
  parseMonthString,
  getMonthRange,
  toMonthString,
  addMonths,
  round2,
  groupByUtcMonth,
} from "@arcula/shared-utils";
import {
  INCOME_COMMITMENT_DAO,
  type IIncomeCommitmentDao,
} from "../daos/income-commitment.dao.interface";

/**
 * "Comprometimento da renda futura" — how much of each upcoming month's
 * expected income is already locked into obligations the user can't easily
 * change: installment parcelas and recurring bills.
 */
export interface IncomeCommitmentMonth {
  month: string;
  expectedIncome: number;
  installmentCommitted: number;
  recurringCommitted: number;
  committed: number;
  free: number;
  /** committed / expectedIncome as a percentage (1 decimal), or null when no income is expected. */
  committedPct: number | null;
}

export interface IncomeCommitmentInstallment {
  installmentPurchaseId: string;
  title: string;
  /** Number of parcelas falling inside the horizon. */
  remainingInstallments: number;
  /** Sum of those parcelas across the horizon. */
  totalInHorizon: number;
}

export interface IncomeCommitmentResult {
  fromMonth: string;
  months: IncomeCommitmentMonth[];
  totalExpectedIncome: number;
  totalCommitted: number;
  totalInstallmentCommitted: number;
  totalRecurringCommitted: number;
  averageCommittedPct: number | null;
  installments: IncomeCommitmentInstallment[];
}

const pct = (part: number, whole: number) =>
  whole > 0 ? Math.round((part / whole) * 1000) / 10 : null;

@Injectable()
export class GetIncomeCommitmentUseCase {
  constructor(
    @Inject(INCOME_COMMITMENT_DAO)
    private readonly dao: IIncomeCommitmentDao,
  ) {}

  async execute(
    userId: string,
    fromMonth: string,
    monthCount = 6,
  ): Promise<IncomeCommitmentResult> {
    const { year, month } = parseMonthString(fromMonth);
    const baseDate = new Date(year, month - 1, 1);

    const ranges = Array.from({ length: monthCount }, (_, i) => {
      const ms = toMonthString(addMonths(baseDate, i));
      const { year: y, month: m } = parseMonthString(ms);
      return { month: ms, ...getMonthRange(y, m) };
    });

    const first = ranges[0];
    const last = ranges[ranges.length - 1];
    if (!first || !last) throw new Error("An income commitment needs at least one month");
    const horizon = { start: first.start, end: last.end };

    // The months are contiguous, so read the whole horizon once and bucket the
    // rows by month here (was one query per month). The purchase breakdown
    // does not depend on those rows, so it runs alongside.
    const [txns, installments] = await Promise.all([
      this.dao.listTransactions(userId, horizon),
      this.installmentBreakdown(userId, horizon.start, horizon.end),
    ]);

    // Dates are date-only (UTC midnight), so bucket them in UTC, the same
    // way getMonthRange builds each month's window.
    const txnsByMonth = groupByUtcMonth(txns);

    const months: IncomeCommitmentMonth[] = ranges.map((r) => {
      let expectedIncome = 0;
      let installmentCommitted = 0;
      let recurringCommitted = 0;
      for (const t of txnsByMonth.get(r.month) ?? []) {
        const amount = t.amount;
        if (t.type === "RECEIVABLE") {
          expectedIncome += amount;
        } else if (t.installmentPurchaseId) {
          installmentCommitted += amount;
        } else if (t.recurringGroupId) {
          recurringCommitted += amount;
        }
      }
      const committed = installmentCommitted + recurringCommitted;

      return {
        month: r.month,
        expectedIncome: round2(expectedIncome),
        installmentCommitted: round2(installmentCommitted),
        recurringCommitted: round2(recurringCommitted),
        committed: round2(committed),
        free: round2(expectedIncome - committed),
        committedPct: pct(committed, expectedIncome),
      };
    });

    const totalExpectedIncome = round2(months.reduce((s, m) => s + m.expectedIncome, 0));
    const totalInstallmentCommitted = round2(
      months.reduce((s, m) => s + m.installmentCommitted, 0),
    );
    const totalRecurringCommitted = round2(months.reduce((s, m) => s + m.recurringCommitted, 0));
    const totalCommitted = round2(totalInstallmentCommitted + totalRecurringCommitted);

    return {
      fromMonth,
      months,
      totalExpectedIncome,
      totalCommitted,
      totalInstallmentCommitted,
      totalRecurringCommitted,
      averageCommittedPct: pct(totalCommitted, totalExpectedIncome),
      installments,
    };
  }

  /** The installment purchases driving the commitment, biggest first. */
  private async installmentBreakdown(
    userId: string,
    start: Date,
    end: Date,
  ): Promise<IncomeCommitmentInstallment[]> {
    const grouped = await this.dao.listInstallmentBreakdown(userId, { start, end });

    return grouped
      .map((g) => ({
        installmentPurchaseId: g.installmentPurchaseId,
        title: g.title ?? "—",
        remainingInstallments: g.count,
        totalInHorizon: round2(g.total),
      }))
      .sort((a, b) => b.totalInHorizon - a.totalInHorizon);
  }
}
