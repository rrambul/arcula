import type { Fund } from "@arcula/shared-types";

export interface FundProgress {
  /** Base amount plus realized (non-planned) contributions. */
  totalAmount: number;
  /** Sum of planned (not-yet-realized) contributions. */
  plannedContributions: number;
  spent: number;
  available: number;
  /** 0–100, capped; null when the fund has no target. */
  goalPct: number | null;
  reached: boolean;
  /** Whole days until the deadline (negative = overdue); null when no deadline. */
  daysLeft: number | null;
}

const MS_PER_DAY = 1000 * 60 * 60 * 24;

/** Derives goal/availability figures for a fund (mirrors the web fund list). */
export function computeFundProgress(fund: Fund, now: Date = new Date()): FundProgress {
  const contributions = fund.contributions ?? [];
  const totalContributions = contributions
    .filter((c) => !c.isPlanned)
    .reduce((sum, c) => sum + c.amount, 0);
  const plannedContributions = contributions
    .filter((c) => c.isPlanned)
    .reduce((sum, c) => sum + c.amount, 0);

  const totalAmount = fund.amount + totalContributions;
  const spent = fund.spent ?? 0;
  const available = totalAmount - spent;

  const hasTarget = fund.targetAmount != null && fund.targetAmount > 0;
  const target = fund.targetAmount ?? 0;
  const goalPct = hasTarget ? Math.min(Math.round((totalAmount / target) * 100), 100) : null;
  const reached = hasTarget ? totalAmount >= target : false;
  const daysLeft = fund.deadline
    ? Math.ceil((new Date(fund.deadline).getTime() - now.getTime()) / MS_PER_DAY)
    : null;

  return { totalAmount, plannedContributions, spent, available, goalPct, reached, daysLeft };
}
