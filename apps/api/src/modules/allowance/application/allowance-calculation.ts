import { parseMonthString, resolveBudgetTarget, round2 } from "@arcula/shared-utils";
import type {
  AllowanceBudgetGroupRow,
  AllowanceGoalRow,
  AllowanceTransactionRow,
  MonthlyTargetOverrideRow,
} from "./daos/monthly-allowance.dao.interface";
import type { AllowanceGoal, MonthlyAllowanceResult } from "./allowance-result";

/** What one month's reads bring back, before any math. */
export interface MonthReads {
  transactions: AllowanceTransactionRow[];
  invested: number;
  goalDeposited: number;
}

/** The reads every month of a batch shares, with the viewed month's target overrides. */
export interface AllowanceShared {
  budgetGroups: AllowanceBudgetGroupRow[];
  goalFunds: AllowanceGoalRow[];
  overrides: Map<string, number>;
}

export function computeMonthlyAllowance(
  month: string,
  safetyMarginPct: number,
  { transactions, invested, goalDeposited }: MonthReads,
  shared: AllowanceShared,
  now: Date = new Date(),
): MonthlyAllowanceResult {
  const { year, month: m } = parseMonthString(month);

  // Income and the three expense buckets left. An expense with a `fundId` is
  // money spent *from* a goal: it was set aside when it went into the goal, so
  // it is neither a new deposit nor a charge on this month's income.
  let expectedIncome = 0;
  let installmentCommitted = 0;
  let recurringCommitted = 0;
  let variableSpent = 0;
  let variableOnCard = 0;
  let variableOnCardUnpaid = 0;

  for (const t of transactions) {
    const amount = t.amount;
    if (t.type === "RECEIVABLE") {
      expectedIncome += amount;
    } else if (t.fundId) {
      continue;
    } else if (t.installmentPurchaseId) {
      installmentCommitted += amount;
    } else if (t.recurringGroupId) {
      recurringCommitted += amount;
    } else {
      variableSpent += amount;
      if (t.creditCardId) {
        variableOnCard += amount;
        // A card purchase is spent the moment it's made, but the money only
        // leaves the account when the fatura is paid — that gap is the whole
        // illusion of "there's still plenty left".
        if (t.status !== "PAID") variableOnCardUnpaid += amount;
      }
    }
  }

  // Targets resolve only now: a share-of-income budget needs the month's
  // income, which the loop above just summed.
  const resolvedTarget = (source: string) =>
    shared.budgetGroups
      .filter((bg) => bg.sourceType === source)
      .reduce(
        (sum, bg) =>
          sum +
          resolveBudgetTarget(
            { monthlyTarget: bg.monthlyTarget, incomePct: bg.incomePct },
            shared.overrides.get(bg.id),
            expectedIncome,
          ),
        0,
      );

  const investmentFloor = resolvedTarget("INVESTMENTS");
  const goalTarget = resolvedTarget("FUND_DEPOSITS");

  const investmentGroups = shared.budgetGroups.filter((bg) => bg.sourceType === "INVESTMENTS");
  const incomePcts = investmentGroups
    .map((bg) => bg.incomePct)
    .filter((pct): pct is number => pct !== null && pct > 0);
  const investmentIncomePct =
    incomePcts.length > 0 ? round2(incomePcts.reduce((sum, pct) => sum + pct, 0)) : null;
  const stretchTarget = round2(
    investmentGroups.reduce((sum, bg) => sum + (bg.stretchTarget ?? 0), 0),
  );

  const investmentReserved = Math.max(investmentFloor, invested);
  const goalReserved = Math.max(goalTarget, goalDeposited);
  const fixedCommitted = installmentCommitted + recurringCommitted;
  const safetyMargin = round2(expectedIncome * (safetyMarginPct / 100));

  const allowance = round2(
    expectedIncome - fixedCommitted - investmentReserved - goalReserved - safetyMargin,
  );
  const stillAvailable = round2(allowance - variableSpent);
  const daysRemaining = daysRemainingIn(year, m, now);

  // The stretch never claims anything: whatever was invested past the floor
  // counts toward it, and the rest only "fits" as far as today's slack goes.
  const stretchInvested = round2(Math.max(0, invested - investmentFloor));
  const stretchAffordable = round2(
    Math.min(Math.max(0, stretchTarget - stretchInvested), Math.max(0, stillAvailable)),
  );

  const goals = buildGoals(shared.goalFunds, year, m);
  const goalsRequiredMonthly = round2(goals.reduce((sum, g) => sum + g.requiredMonthly, 0));
  const reservedForFuture = round2(investmentReserved + goalReserved);

  return {
    month,
    safetyMarginPct,
    expectedIncome: round2(expectedIncome),
    installmentCommitted: round2(installmentCommitted),
    recurringCommitted: round2(recurringCommitted),
    fixedCommitted: round2(fixedCommitted),
    investmentFloor: round2(investmentFloor),
    invested: round2(invested),
    investmentReserved: round2(investmentReserved),
    goalTarget: round2(goalTarget),
    goalDeposited: round2(goalDeposited),
    goalReserved: round2(goalReserved),
    safetyMargin,
    allowance,
    variableSpent: round2(variableSpent),
    variableOnCard: round2(variableOnCard),
    variableOnCardUnpaid: round2(variableOnCardUnpaid),
    stillAvailable,
    spentPct: allowance > 0 ? Math.round((variableSpent / allowance) * 1000) / 10 : null,
    daysRemaining,
    dailyPace: daysRemaining > 0 ? round2(stillAvailable / daysRemaining) : null,
    reservedForFuture,
    goalsRequiredMonthly,
    goalsCoverage: round2(reservedForFuture - goalsRequiredMonthly),
    goals,
    investmentIncomePct,
    stretchTarget,
    stretchInvested,
    stretchAffordable,
  };
}

/**
 * Days left in the viewed month, counting today. A past month has none (the
 * pace line is meaningless), a future month has all of them.
 */
export function daysRemainingIn(year: number, month: number, now: Date = new Date()): number {
  const daysInMonth = new Date(year, month, 0).getDate();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  if (year > currentYear || (year === currentYear && month > currentMonth)) {
    return daysInMonth;
  }
  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    return 0;
  }
  return daysInMonth - now.getDate() + 1;
}

/**
 * What each goal with a target and a deadline still needs per month. Once the
 * deadline is in the past (or is the viewed month itself) the whole shortfall
 * is due at once, so it lands on a single month rather than dividing by zero.
 */
export function buildGoals(
  funds: AllowanceGoalRow[],
  year: number,
  month: number,
): AllowanceGoal[] {
  return funds
    .map((f) => {
      const current = round2(
        f.amount +
          f.contributions.filter((c) => !c.isPlanned).reduce((sum, c) => sum + c.amount, 0),
      );
      const monthsRemaining = Math.max(
        0,
        (f.deadline.getUTCFullYear() - year) * 12 + (f.deadline.getUTCMonth() + 1 - month),
      );
      const shortfall = Math.max(0, f.targetAmount - current);
      return {
        fundId: f.id,
        name: f.name,
        target: round2(f.targetAmount),
        current,
        deadline: f.deadline.toISOString().slice(0, 10),
        monthsRemaining,
        requiredMonthly: round2(shortfall / Math.max(1, monthsRemaining)),
      };
    })
    .filter((g) => g.target > 0)
    .sort((a, b) => b.requiredMonthly - a.requiredMonthly);
}

/** The target overrides keyed by month, then by budget group. */
export function groupOverridesByMonth(
  targetOverrides: readonly MonthlyTargetOverrideRow[],
): Map<string, Map<string, number>> {
  const overridesByMonth = new Map<string, Map<string, number>>();
  for (const o of targetOverrides) {
    let forMonth = overridesByMonth.get(o.month);
    if (!forMonth) {
      forMonth = new Map();
      overridesByMonth.set(o.month, forMonth);
    }
    forMonth.set(o.budgetGroupId, o.amount);
  }
  return overridesByMonth;
}
