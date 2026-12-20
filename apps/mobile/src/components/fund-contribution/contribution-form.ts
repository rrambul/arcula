import type { NewFundContribution } from "@/api/use-finances";
import { fromDateInput, isValidDateInput, todayInput } from "@/lib/date-input";
import { parseDecimalInput } from "@/lib/decimal-input";

/** Every field the goal contribution form edits, as the inputs hold them. */
export interface ContributionFormState {
  /** Raw amount text; accepts a decimal comma. */
  amount: string;
  description: string;
  /** YYYY-MM-DD */
  date: string;
  /** A deposit the user is only planning, not one that happened. */
  planned: boolean;
}

/** The form's starting values: a deposit dated today. */
export function initialContributionForm(now: Date = new Date()): ContributionFormState {
  return { amount: "", description: "", date: todayInput(now), planned: false };
}

/** True when the amount is positive and nothing is in flight. */
export function canSaveContribution(form: ContributionFormState, busy: boolean): boolean {
  return parseDecimalInput(form.amount) > 0 && !busy;
}

/** True when the date is a real YYYY-MM-DD date. */
export function contributionDateValid(form: ContributionFormState): boolean {
  return isValidDateInput(form.date);
}

/** Builds the payload of `POST /funds/:id/contributions`. */
export function buildContributionPayload(form: ContributionFormState): NewFundContribution {
  return {
    amount: parseDecimalInput(form.amount),
    description: form.description.trim() || null,
    isPlanned: form.planned,
    date: fromDateInput(form.date),
  };
}
