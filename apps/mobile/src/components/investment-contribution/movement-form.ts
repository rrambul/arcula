import { MovementType } from "@arcula/shared-types";

import type { NewMovement } from "@/api/use-finances";
import { fromDateInput, isValidDateInput, todayInput } from "@/lib/date-input";
import { parseDecimalInput } from "@/lib/decimal-input";

/** Every field the investment movement form edits, as the inputs hold them. */
export interface MovementFormState {
  type: MovementType;
  /** Raw amount text; accepts a decimal comma. */
  amount: string;
  /** YYYY-MM-DD */
  date: string;
  notes: string;
  /** A movement the user is only planning, not one that happened. */
  planned: boolean;
}

/** The form's starting values: an aporte dated today. */
export function initialMovementForm(now: Date = new Date()): MovementFormState {
  return {
    type: MovementType.APORTE,
    amount: "",
    date: todayInput(now),
    notes: "",
    planned: false,
  };
}

/** True when the amount is positive and nothing is in flight. */
export function canSaveMovement(form: MovementFormState, busy: boolean): boolean {
  return parseDecimalInput(form.amount) > 0 && !busy;
}

/** True when the date is a real YYYY-MM-DD date. */
export function movementDateValid(form: MovementFormState): boolean {
  return isValidDateInput(form.date);
}

/** Builds the payload of `POST /investments/:id/movements`. */
export function buildMovementPayload(form: MovementFormState): NewMovement {
  return {
    type: form.type,
    amount: parseDecimalInput(form.amount),
    date: fromDateInput(form.date),
    isPlanned: form.planned,
    notes: form.notes.trim() || null,
  };
}
