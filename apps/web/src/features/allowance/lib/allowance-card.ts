import type { MonthlyAllowance } from "@arcula/shared-types";
import { MONTH_END, paceWindow, type PaceWindow } from "./use-pace-end-day";

/** Pure derivations behind the allowance card: progress, tone, pace and what the pace line says. */

/** How far along a target is, as a whole percentage capped at 100 (0 without a target). */
export function progressPct(done: number, target: number): number {
  return target > 0 ? Math.min(100, Math.round((done / target) * 100)) : 0;
}

/** Red when overspent, amber from 80% spent, green otherwise. */
export type AllowanceTone = "overspent" | "tight" | "ok";

export function allowanceTone(stillAvailable: number, spentPct: number | null): AllowanceTone {
  if (stillAvailable < 0) return "overspent";
  if (spentPct !== null && spentPct >= 80) return "tight";
  return "ok";
}

export interface AllowanceCardModel {
  /** Progress toward the aporte claimed off the top ("Compromisso mensal"). */
  commitmentPct: number;
  /** Whether the user set an extra amount they'd like to invest when the month leaves room ("meta estendida"). */
  hasStretch: boolean;
  stretchDone: boolean;
  stretchPct: number;
  tone: AllowanceTone;
  /** The days the pace spreads over, null once the month is closed. */
  pace: PaceWindow | null;
  /** What's left divided over the pace window, rounded to cents; null once the month is closed. */
  dailyPace: number | null;
  /** Whether anything is claimed off the top (an aporte or goal deposits). */
  hasReservation: boolean;
}

/** Everything the card derives from the month's allowance and the chosen end day. */
export function allowanceCardModel(
  data: MonthlyAllowance,
  month: string,
  endDayChoice: number,
): AllowanceCardModel {
  const {
    stillAvailable,
    spentPct,
    daysRemaining,
    investmentFloor,
    invested,
    goalTarget,
    stretchTarget,
    stretchInvested,
  } = data;

  // "Compromisso mensal" is the aporte claimed off the top; "meta estendida" is
  // the extra the user would like to invest when the month leaves room for it.
  const hasStretch = stretchTarget > 0;

  // The API's pace spreads what's left to the month end; the user can stop it
  // earlier (the day before payday, say), so it's divided here instead.
  const pace = daysRemaining > 0 ? paceWindow(month, daysRemaining, endDayChoice) : null;

  return {
    commitmentPct: progressPct(invested, investmentFloor),
    hasStretch,
    stretchDone: hasStretch && stretchInvested >= stretchTarget,
    stretchPct: hasStretch ? progressPct(stretchInvested, stretchTarget) : 0,
    tone: allowanceTone(stillAvailable, spentPct),
    pace,
    dailyPace: pace ? Math.round((stillAvailable / pace.days) * 100) / 100 : null,
    // Nothing is claimed off the top yet, so the allowance is just "what's left" —
    // the very framing this card exists to replace. Say so instead of pretending.
    hasReservation: investmentFloor > 0 || goalTarget > 0,
  };
}

/** What the line under the headline says, as the i18n key and its raw values. */
export type PaceCopy =
  | { key: "overspent"; amount: number }
  | { key: "pace"; amount: number; days: number }
  | { key: "paceUntil"; amount: number; days: number; day: number }
  | { key: "monthClosed" };

export function paceCopy(
  stillAvailable: number,
  pace: PaceWindow | null,
  dailyPace: number | null,
): PaceCopy {
  if (stillAvailable < 0) return { key: "overspent", amount: Math.abs(stillAvailable) };
  if (!pace || dailyPace === null) return { key: "monthClosed" };
  if (pace.endDay === MONTH_END) return { key: "pace", amount: dailyPace, days: pace.days };
  return { key: "paceUntil", amount: dailyPace, days: pace.days, day: pace.endDay };
}

/** The days the end-day picker offers: from today up to the day before the month end (the month end is its own option). */
export function endDayOptions(pace: PaceWindow): number[] {
  return Array.from({ length: pace.daysInMonth - pace.firstDay }, (_, i) => pace.firstDay + i);
}
