import type { z } from "zod";
import { MovementType } from "@arcula/shared-types";
import type { InvestmentMovement } from "@arcula/shared-types";
import type { createMovementSchema } from "@arcula/shared-validators";
import { todayFormDate } from "@/lib/date-input";

/** What the fields hold (`isPlanned` optional); the submit handler gets the parsed output. */
export type MovementFormInput = z.input<typeof createMovementSchema>;

/** A new movement: an aporte dated today, its amount blank until typed. */
export function emptyMovementForm(): MovementFormInput {
  return {
    type: MovementType.APORTE,
    amount: Number.NaN,
    date: todayFormDate(),
    isPlanned: false,
    recordTransaction: true,
    notes: null,
  };
}

/** The form's values when the dialog opens: the movement being edited, or a new one. */
export function movementFormValues(movement: InvestmentMovement | undefined): MovementFormInput {
  return movement
    ? {
        type: movement.type,
        amount: movement.amount,
        date: new Date(movement.date),
        isPlanned: movement.isPlanned,
        notes: movement.notes ?? null,
      }
    : emptyMovementForm();
}
