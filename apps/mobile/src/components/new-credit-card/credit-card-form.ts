import type { CreditCard } from "@arcula/shared-types";

import type { CreditCardInput } from "@/api/use-finances";
import { COLOR_PALETTE } from "@/components/ui";
import { parseDecimalInput } from "@/lib/decimal-input";

/** Every field the credit card form edits, as the inputs hold them. */
export interface CreditCardFormState {
  name: string;
  brand: string;
  /** Raw limit text; accepts a decimal comma. */
  creditLimit: string;
  /** Day of the month, as typed. */
  closingDay: string;
  /** Day of the month, as typed. */
  dueDay: string;
  color: string;
}

/** The form's starting values: blank for a new card, prefilled when editing. */
export function initialCreditCardForm(existing?: CreditCard): CreditCardFormState {
  return {
    name: existing?.name ?? "",
    brand: existing?.brand ?? "",
    creditLimit: existing?.creditLimit != null ? String(existing.creditLimit) : "",
    closingDay: existing?.closingDay != null ? String(existing.closingDay) : "",
    dueDay: existing?.dueDay != null ? String(existing.dueDay) : "",
    color: existing?.color ?? COLOR_PALETTE[0],
  };
}

/** True when the form has a name, a positive limit and days 1–31, and nothing is in flight. */
export function canSaveCreditCard(form: CreditCardFormState, busy: boolean): boolean {
  const limitValue = parseDecimalInput(form.creditLimit);
  const closingValue = parseInt(form.closingDay, 10);
  const dueValue = parseInt(form.dueDay, 10);
  return (
    form.name.trim().length > 0 &&
    limitValue > 0 &&
    closingValue >= 1 &&
    closingValue <= 31 &&
    dueValue >= 1 &&
    dueValue <= 31 &&
    !busy
  );
}

/** Builds the create/update payload. */
export function buildCreditCardPayload(form: CreditCardFormState): CreditCardInput {
  return {
    name: form.name.trim(),
    brand: form.brand.trim() || null,
    creditLimit: parseDecimalInput(form.creditLimit),
    closingDay: parseInt(form.closingDay, 10),
    dueDay: parseInt(form.dueDay, 10),
    color: form.color,
  };
}
