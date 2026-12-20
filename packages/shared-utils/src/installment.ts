import { addUtcMonths } from "./date";

/**
 * Distributes a total amount evenly across N installments.
 * The last installment absorbs any rounding remainder.
 * Returns amounts in cents (integers) for precision.
 */
export function distributeInstallments(totalAmount: number, numInstallments: number): number[] {
  const totalCents = Math.round(totalAmount * 100);
  const baseCents = Math.floor(totalCents / numInstallments);
  const remainder = totalCents - baseCents * numInstallments;

  const installments: number[] = [];
  for (let i = 0; i < numInstallments; i++) {
    const cents = i < numInstallments - 1 ? baseCents : baseCents + remainder;
    installments.push(cents / 100);
  }

  return installments;
}

export interface InstallmentScheduleItem {
  /** 1-based installment index. */
  number: number;
  amount: number;
  /** UTC date for this installment (same day-of-month, advancing one month each). */
  date: Date;
}

/**
 * Build the per-installment schedule (amount + UTC date) for a purchase.
 * Each installment is total/N rounded to cents; the final installment absorbs
 * the rounding remainder. Shared by the installments module and CSV import so
 * both generate identical child transactions.
 */
export function buildInstallmentSchedule(
  totalAmount: number,
  numInstallments: number,
  firstInstallmentDate: Date,
): InstallmentScheduleItem[] {
  const installmentAmount = Math.round((totalAmount / numInstallments) * 100) / 100;
  const remainder = Math.round((totalAmount - installmentAmount * numInstallments) * 100) / 100;

  return Array.from({ length: numInstallments }, (_, i) => ({
    number: i + 1,
    amount:
      i === numInstallments - 1
        ? Math.round((installmentAmount + remainder) * 100) / 100
        : installmentAmount,
    date: addUtcMonths(firstInstallmentDate, i),
  }));
}

/**
 * What each installment costs when a price is split, or null when there is
 * nothing to show: one installment, no price yet, or a count that is not a
 * whole number (a half-typed form field). The last installment can differ by a
 * cent; this is the amount of the others, the "10x of R$ 120" a price tag shows.
 */
export function splitInstallmentAmount(price: number, installments: number): number | null {
  if (!(price > 0) || !Number.isInteger(installments) || installments <= 1) return null;
  return installmentPreview(price, installments, null).installmentAmount;
}

export interface InstallmentPreview {
  /** The per-installment amount, 0 until there is a positive total and at least one installment. */
  installmentAmount: number;
  /** The last parcela absorbs the rounding remainder, so it can differ from the others by a cent. */
  lastInstallmentAmount: number;
  /** When the last installment falls due, null without a usable first date. */
  lastDate: Date | null;
}

/**
 * The live preview a new-installment form shows under its amount fields, for
 * web and mobile alike: the per-installment amount, the last one's amount and
 * its due date.
 */
export function installmentPreview(
  totalAmount: number,
  numInstallments: number,
  firstInstallmentDate: Date | string | null | undefined,
): InstallmentPreview {
  // The amounts come from the same split the API applies when it generates the
  // parcelas, so the preview can't disagree with them by a cent: every parcela
  // is total/n rounded to cents and the last one absorbs the rounding
  // remainder. Only the amounts are read here; the dates come from the typed
  // first date below, so the schedule's base date is a placeholder.
  const schedule =
    totalAmount > 0 && numInstallments >= 1
      ? buildInstallmentSchedule(totalAmount, numInstallments, new Date(0))
      : [];
  const installmentAmount = schedule[0]?.amount ?? 0;
  const lastInstallmentAmount = schedule[schedule.length - 1]?.amount ?? 0;

  // The date input gives a UTC-midnight date, so the months are stepped in UTC
  // (local getters would read the 1st as the previous day in UTC-3) and the day
  // is clamped to the target month's end, as the generated parcelas are.
  const base = firstInstallmentDate ? new Date(firstInstallmentDate) : null;
  const lastDate =
    base && !isNaN(base.getTime()) && numInstallments >= 1
      ? addUtcMonths(base, numInstallments - 1)
      : null;

  return { installmentAmount, lastInstallmentAmount, lastDate };
}
