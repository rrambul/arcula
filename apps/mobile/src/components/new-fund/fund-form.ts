import type { Fund } from "@arcula/shared-types";

import type { NewFund } from "@/api/use-finances";
import { fromDateInput, isValidDateInput, toDateInput } from "@/lib/date-input";
import { parseDecimalInput } from "@/lib/decimal-input";

/** Every field the goal form edits, as the inputs hold them. */
export interface FundFormState {
  name: string;
  /** Raw starting amount text; accepts a decimal comma. */
  amount: string;
  /** Raw target text, or "" for no target. */
  target: string;
  description: string;
  /** YYYY-MM-DD, or "" for no deadline. */
  deadline: string;
  categoryId: string | null;
}

/** The form's starting values: blank for a new goal, prefilled when editing. */
export function initialFundForm(existing?: Fund): FundFormState {
  return {
    name: existing?.name ?? "",
    amount: existing ? String(existing.amount) : "",
    target: existing?.targetAmount != null ? String(existing.targetAmount) : "",
    description: existing?.description ?? "",
    deadline: existing?.deadline ? toDateInput(existing.deadline) : "",
    categoryId: existing?.categoryId ?? null,
  };
}

/**
 * True when the form has a name and a readable starting amount, and nothing is
 * in flight. A goal may start at 0 (a blank amount reads as 0); only a
 * malformed amount blocks saving.
 */
export function canSaveFund(form: FundFormState, busy: boolean): boolean {
  return form.name.trim().length > 0 && parseDecimalInput(form.amount) >= 0 && !busy;
}

/** True when the deadline is blank or a real YYYY-MM-DD date. */
export function fundDatesValid(form: FundFormState): boolean {
  return !form.deadline.trim() || isValidDateInput(form.deadline);
}

/**
 * Builds the create/update payload. An edit keeps the stored date of the goal
 * (`existing`); a new goal is dated `now`.
 */
export function buildFundPayload(
  form: FundFormState,
  existing?: Pick<Fund, "date">,
  now: Date = new Date(),
): NewFund {
  const targetValue = form.target.trim() ? parseDecimalInput(form.target) : null;
  const trimmedDescription = form.description.trim();
  return {
    name: form.name.trim(),
    amount: parseDecimalInput(form.amount),
    targetAmount: targetValue && targetValue > 0 ? targetValue : null,
    description: trimmedDescription ? trimmedDescription : null,
    deadline: form.deadline.trim() ? fromDateInput(form.deadline) : null,
    categoryId: form.categoryId,
    date: existing ? new Date(existing.date).toISOString() : now.toISOString(),
  };
}
