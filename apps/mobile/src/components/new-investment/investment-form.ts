import { InvestmentType } from "@arcula/shared-types";
import type { BenchmarkType, Investment, Liquidity } from "@arcula/shared-types";

import type { InvestmentMetadata, InvestmentUpdate, NewInvestment } from "@/api/use-finances";
import { fromDateInput, isValidDateInput, toDateInput } from "@/lib/date-input";
import { parseDecimalInput, parsePreciseDecimalInput } from "@/lib/decimal-input";

/** Every field the investment form edits, as the inputs hold them. */
export interface InvestmentFormState {
  name: string;
  type: InvestmentType;
  /** Raw amount text; accepts a decimal comma. */
  amount: string;
  /** Raw target text, or "" for no target. */
  targetValue: string;
  planned: boolean;
  // Advanced (optional) position metadata.
  institution: string;
  liquidity: Liquidity | null;
  /** YYYY-MM-DD, or "" for none. */
  maturityDate: string;
  quantity: string;
  unitPrice: string;
  benchmarkType: BenchmarkType | null;
  benchmarkValue: string;
  notes: string;
}

/** The form's starting values: blank for a new investment, prefilled when editing. */
export function initialInvestmentForm(existing?: Investment): InvestmentFormState {
  return {
    name: existing?.name ?? "",
    type: existing?.type ?? InvestmentType.TREASURY,
    amount: existing ? String(existing.amount) : "",
    targetValue: existing?.targetValue != null ? String(existing.targetValue) : "",
    planned: existing?.isPlanned ?? false,
    institution: existing?.institution ?? "",
    liquidity: existing?.liquidity ?? null,
    maturityDate: toDateInput(existing?.maturityDate ?? null),
    quantity: existing?.quantity != null ? String(existing.quantity) : "",
    unitPrice: existing?.unitPrice != null ? String(existing.unitPrice) : "",
    benchmarkType: existing?.benchmarkType ?? null,
    benchmarkValue: existing?.benchmarkValue != null ? String(existing.benchmarkValue) : "",
    notes: existing?.notes ?? "",
  };
}

/** True when the form has a name and a positive amount, and nothing is in flight. */
export function canSaveInvestment(form: InvestmentFormState, busy: boolean): boolean {
  return form.name.trim().length > 0 && parseDecimalInput(form.amount) > 0 && !busy;
}

/** True when the maturity date is blank or a real YYYY-MM-DD date. */
export function investmentDatesValid(form: InvestmentFormState): boolean {
  return !form.maturityDate || isValidDateInput(form.maturityDate);
}

/**
 * The optional fields of the payload. Blank or malformed ones are left out,
 * except the target, which goes out as null when `editing`. Throws a
 * RangeError when the maturity date is malformed.
 */
export function buildInvestmentMetadata(
  form: InvestmentFormState,
  editing: boolean,
): InvestmentMetadata & { notes?: string | null } {
  const { targetValue, quantity, unitPrice, benchmarkValue } = form;
  const meta: InvestmentMetadata & { notes?: string | null } = {};
  const targetValueNum = parseDecimalInput(targetValue);
  if (targetValue.trim() && Number.isFinite(targetValueNum) && targetValueNum > 0) {
    meta.targetValue = targetValueNum;
  } else if (editing) {
    // Clearing the field drops the goal — the other optional fields keep their
    // stored value when left blank, but a target you erased should go away.
    meta.targetValue = null;
  }
  const trimmedInstitution = form.institution.trim();
  if (trimmedInstitution) meta.institution = trimmedInstitution;
  if (form.liquidity) meta.liquidity = form.liquidity;
  if (form.maturityDate) meta.maturityDate = fromDateInput(form.maturityDate);
  const quantityValue = parsePreciseDecimalInput(quantity);
  if (quantity.trim() && Number.isFinite(quantityValue)) meta.quantity = quantityValue;
  const unitPriceValue = parsePreciseDecimalInput(unitPrice);
  if (unitPrice.trim() && Number.isFinite(unitPriceValue)) meta.unitPrice = unitPriceValue;
  if (form.benchmarkType) meta.benchmarkType = form.benchmarkType;
  const benchmarkValueNum = parsePreciseDecimalInput(benchmarkValue);
  if (benchmarkValue.trim() && Number.isFinite(benchmarkValueNum))
    meta.benchmarkValue = benchmarkValueNum;
  const trimmedNotes = form.notes.trim();
  if (trimmedNotes) meta.notes = trimmedNotes;
  return meta;
}

/** Builds the update payload for the investment being edited. */
export function buildInvestmentUpdate(form: InvestmentFormState): InvestmentUpdate {
  return {
    name: form.name.trim(),
    type: form.type,
    amount: parseDecimalInput(form.amount),
    isPlanned: form.planned,
    ...buildInvestmentMetadata(form, true),
  };
}

/** Builds the create payload, dated `now`. */
export function buildNewInvestment(
  form: InvestmentFormState,
  now: Date = new Date(),
): NewInvestment {
  return {
    name: form.name.trim(),
    type: form.type,
    amount: parseDecimalInput(form.amount),
    isPlanned: form.planned,
    date: now.toISOString(),
    ...buildInvestmentMetadata(form, false),
  };
}
