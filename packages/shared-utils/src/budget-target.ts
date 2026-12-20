import { round2 } from "./format";

/**
 * The month's target for a budget group, resolved in priority order:
 *
 *   1. a per-month override, when the user set one for that month;
 *   2. `incomePct` × the month's expected income, when the group is defined as
 *      a share of income and the month has income on file;
 *   3. the group's standing `monthlyTarget`.
 *
 * Shared by the allowance and the monthly summary so "20% da renda" means the
 * same number everywhere.
 */
export function resolveBudgetTarget(
  group: { monthlyTarget: number; incomePct?: number | null },
  override: number | undefined | null,
  expectedIncome: number,
): number {
  if (override !== undefined && override !== null) return round2(override);
  if (group.incomePct != null && group.incomePct > 0 && expectedIncome > 0) {
    return round2(expectedIncome * (group.incomePct / 100));
  }
  return round2(group.monthlyTarget);
}
