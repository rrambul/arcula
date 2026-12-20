import {
  CategoryType,
  RecurrenceFrequency,
  TransactionStatus,
  TransactionType,
} from "@arcula/shared-types";
import type { Transaction } from "@arcula/shared-types";
import { parseTags } from "@arcula/shared-utils";

import type { NewTransaction } from "@/api/use-finances";
import { fromDateInput, isValidDateInput, toDateInput, todayInput } from "@/lib/date-input";
import { parseDecimalInput } from "@/lib/decimal-input";

/** Every field the transaction form edits, as the inputs hold them. */
export interface TransactionFormState {
  type: TransactionType;
  /** Paid/received (true) or planned (false). */
  realized: boolean;
  title: string;
  /** Raw amount text; accepts a decimal comma. */
  amount: string;
  categoryId: string | null;
  /** YYYY-MM-DD */
  dateValue: string;
  description: string;
  /** Comma-separated tags, as typed. */
  tagsText: string;
  creditCardId: string | null;
  fundId: string | null;
  recurring: boolean;
  frequency: RecurrenceFrequency;
  /** YYYY-MM-DD, or "" for no end date. */
  recurrenceEnd: string;
}

/** The form's starting values: blank for a new transaction, prefilled when editing. */
export function initialTransactionForm(
  existing?: Transaction,
  now: Date = new Date(),
): TransactionFormState {
  return {
    type: existing?.type ?? TransactionType.EXPENSE,
    realized: existing ? existing.status !== TransactionStatus.PLANNED : true,
    title: existing?.title ?? "",
    amount: existing ? String(existing.amount) : "",
    categoryId: existing?.categoryId ?? null,
    // A stored date is a UTC-midnight calendar day; a new one starts on today's local day.
    dateValue: existing ? toDateInput(existing.date) : todayInput(now),
    description: existing?.description ?? "",
    tagsText: (existing?.tags ?? []).join(", "),
    creditCardId: existing?.creditCardId ?? null,
    fundId: existing?.fundId ?? null,
    // Older series rows may lack a frequency; they are still in their series,
    // and opening them as one-time would take them out of it on save.
    recurring: !!(existing?.recurrenceFrequency || existing?.recurringGroupId),
    frequency: existing?.recurrenceFrequency ?? RecurrenceFrequency.MONTHLY,
    // Stays blank when editing: a transaction stores no end date (only its
    // frequency and series id), and the API reads an end date on update as
    // "generate copies up to here", so prefilling one would duplicate rows.
    recurrenceEnd: "",
  };
}

/** The category type that matches a transaction type. */
export function categoryTypeFor(type: TransactionType): CategoryType {
  return type === TransactionType.EXPENSE ? CategoryType.EXPENSE : CategoryType.RECEIVABLE;
}

/** The status to save: PAID/RECEIVED when realized (by type), else PLANNED. */
export function statusFor(type: TransactionType, realized: boolean): TransactionStatus {
  return realized
    ? type === TransactionType.EXPENSE
      ? TransactionStatus.PAID
      : TransactionStatus.RECEIVED
    : TransactionStatus.PLANNED;
}

/** True when the form has a title, a positive amount and a category, and nothing is in flight. */
export function canSaveTransaction(form: TransactionFormState, busy: boolean): boolean {
  return (
    form.title.trim().length > 0 && parseDecimalInput(form.amount) > 0 && !!form.categoryId && !busy
  );
}

/** True when the date, and the end date of a recurring transaction (if any), are real YYYY-MM-DD dates. */
export function transactionDatesValid(form: TransactionFormState): boolean {
  return (
    isValidDateInput(form.dateValue) &&
    (!form.recurring || !form.recurrenceEnd || isValidDateInput(form.recurrenceEnd))
  );
}

/**
 * Builds the create/update payload, or null when no category is picked yet.
 * When `editing` a one-time transaction, the recurrence fields go out as
 * explicit nulls: the update is a partial PATCH, so leaving them out would
 * keep the row's old frequency.
 */
export function buildTransactionPayload(
  form: TransactionFormState,
  { editing = false }: { editing?: boolean } = {},
): NewTransaction | null {
  const { categoryId } = form;
  if (!categoryId) return null;
  return {
    title: form.title.trim(),
    amount: parseDecimalInput(form.amount),
    categoryId,
    type: form.type,
    status: statusFor(form.type, form.realized),
    date: fromDateInput(form.dateValue),
    description: form.description.trim() ? form.description.trim() : null,
    tags: parseTags(form.tagsText),
    creditCardId: form.creditCardId,
    fundId: form.fundId,
    ...(form.recurring
      ? {
          recurrenceFrequency: form.frequency,
          recurrenceEndDate: form.recurrenceEnd ? fromDateInput(form.recurrenceEnd) : null,
        }
      : editing
        ? { recurrenceFrequency: null, recurrenceEndDate: null }
        : {}),
  };
}
