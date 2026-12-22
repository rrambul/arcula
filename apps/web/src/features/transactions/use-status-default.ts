"use client";

import { useCallback, useEffect, useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { CreateTransactionInput } from "@arcula/shared-validators";
import { toDateInputValue } from "@/lib/date-input";
import { getDoneStatus, statusesForType } from "./lib/transactions";
import { defaultStatus } from "./lib/transaction-form";

/**
 * Keeps the form's status following its date and type until the user picks
 * one: done (paid / received) for today or earlier, planned for a later date.
 * A status the form opened with on purpose (an edited row, a prefill) counts as
 * picked. Returns the handler that marks the status picked, for the select's
 * onChange.
 */
export function useStatusDefault({
  form,
  open,
  pickedOnOpen,
}: {
  form: Pick<UseFormReturn<CreateTransactionInput>, "watch" | "getValues" | "setValue">;
  open: boolean;
  /** True when the form opens on a status of its own: editing, or a prefilled status. */
  pickedOnOpen: boolean;
}): () => void {
  const [picked, setPicked] = useState(pickedOnOpen);
  const { watch, getValues, setValue } = form;
  const type = watch("type");
  const day = toDateInputValue(watch("date"));

  useEffect(() => {
    if (open) setPicked(pickedOnOpen);
  }, [open, pickedOnOpen]);

  useEffect(() => {
    if (!picked) {
      setValue("status", defaultStatus(type, new Date(day)));
      return;
    }
    // An expense is paid, income is received: switching the type moves a done
    // status across rather than leaving one the new type can't have.
    if (!statusesForType(type).includes(getValues("status"))) {
      setValue("status", getDoneStatus(type));
    }
  }, [picked, type, day, getValues, setValue]);

  return useCallback(() => setPicked(true), []);
}
