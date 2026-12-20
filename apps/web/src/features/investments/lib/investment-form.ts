import type { z } from "zod";
import { InvestmentType } from "@arcula/shared-types";
import type { Investment } from "@arcula/shared-types";
import type { createInvestmentSchema } from "@arcula/shared-validators";
import { toMonthString } from "@arcula/shared-utils";
import { todayFormDate } from "@/lib/date-input";

/** Pure helpers behind the investment form dialog (form values and the blank-to-null input parsers). */

/** What the fields hold (`isPlanned` optional); the submit handler gets the parsed output. */
export type InvestmentFormInput = z.input<typeof createInvestmentSchema>;

/**
 * Form values for a new position. The amount starts blank (NaN), not 0: a
 * prefilled zero has to be deleted before typing and reads as a real amount.
 */
export function emptyInvestmentForm(): InvestmentFormInput {
  return {
    name: "",
    type: InvestmentType.FIXED_INCOME,
    amount: Number.NaN,
    date: todayFormDate(),
    isPlanned: false,
    recordTransaction: true,
    notes: null,
    currentValue: null,
    targetValue: null,
    institution: null,
    maturityDate: null,
    liquidity: null,
    quantity: null,
    unitPrice: null,
    benchmarkType: null,
    benchmarkValue: null,
  };
}

/** Form values for editing an existing position. */
export function investmentFormValues(investment: Investment): InvestmentFormInput {
  return {
    name: investment.name,
    type: investment.type,
    amount: investment.amount,
    date: new Date(investment.date),
    isPlanned: investment.isPlanned,
    notes: investment.notes,
    currentValue: investment.currentValue ?? null,
    targetValue: investment.targetValue ?? null,
    institution: investment.institution ?? null,
    maturityDate: investment.maturityDate ? new Date(investment.maturityDate) : null,
    liquidity: investment.liquidity ?? null,
    quantity: investment.quantity ?? null,
    unitPrice: investment.unitPrice ?? null,
    benchmarkType: investment.benchmarkType ?? null,
    benchmarkValue: investment.benchmarkValue ?? null,
  };
}

/** `setValueAs` for an optional number input: blank means null, anything else is the number typed. */
export function nullableNumber(value: unknown): number | null {
  return value === "" || value === null || value === undefined ? null : Number(value);
}

/** `setValueAs` for an optional text input or select: blank means null. */
export function nullableString(value: string | null | undefined): string | null {
  return value === "" || value == null ? null : value;
}

/**
 * A new planned position for the given YYYY-MM month: today when that is the
 * current month, else the 1st of it, so it lands under the planned tab the
 * user came from.
 */
export function plannedInvestmentDefaults(
  month: string,
  now: Date = new Date(),
): Pick<InvestmentFormInput, "isPlanned" | "date"> {
  return {
    isPlanned: true,
    date: toMonthString(now) === month ? todayFormDate(now) : new Date(`${month}-01`),
  };
}

/** Whether any of the optional details (institution, maturity, quantity, …) is filled in. */
export function hasPositionDetails(values: InvestmentFormInput): boolean {
  return [
    values.institution,
    values.maturityDate,
    values.liquidity,
    values.quantity,
    values.unitPrice,
    values.benchmarkType,
    values.benchmarkValue,
  ].some((v) => v != null && v !== "");
}
