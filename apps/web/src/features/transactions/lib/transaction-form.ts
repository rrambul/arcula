import { RecurrenceFrequency, TransactionStatus, TransactionType } from "@arcula/shared-types";
import type { ReceiptExtraction, Transaction } from "@arcula/shared-types";
import type { CreateTransactionInput } from "@arcula/shared-validators";
import { parseTags } from "@arcula/shared-utils";
import type { ReceiptMediaType } from "../api/use-scan-receipt";
import type { NewTransactionPrefill } from "@/lib/stores/ui-store";
import { localDay, toDateInputValue } from "@/lib/date-input";
import { getDoneStatus } from "./transactions";

/** Pure helpers behind the transaction form dialog (receipt checks, form values, submit payload). */

/** The `transactions` message key that names each status. */
export const STATUS_LABEL_KEYS: Record<TransactionStatus, string> = {
  [TransactionStatus.PLANNED]: "statusPlanned",
  [TransactionStatus.PAID]: "statusPaid",
  [TransactionStatus.RECEIVED]: "statusReceived",
  [TransactionStatus.OVERDUE]: "statusOverdue",
};

/** Receipt images larger than this are rejected before upload (the API caps JSON bodies at 8 MB). */
export const MAX_RECEIPT_MB = 5;
export const MAX_RECEIPT_BYTES = MAX_RECEIPT_MB * 1024 * 1024;

/** The image types the vision endpoint accepts. */
export const ALLOWED_RECEIPT_TYPES: ReceiptMediaType[] = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

export type ReceiptFileCheck =
  { ok: true; mediaType: ReceiptMediaType } | { ok: false; error: "unsupportedType" | "tooLarge" };

function isReceiptMediaType(type: string): type is ReceiptMediaType {
  return (ALLOWED_RECEIPT_TYPES as string[]).includes(type);
}

/**
 * Whether a picked file may be sent to the receipt scanner. The type is checked
 * first, then the size (a file exactly at the limit is accepted).
 */
export function checkReceiptFile(file: { type: string; size: number }): ReceiptFileCheck {
  // Only what the vision endpoint accepts leaves the browser; anything else is
  // rejected here rather than relabelled and sent anyway.
  if (!isReceiptMediaType(file.type)) return { ok: false, error: "unsupportedType" };
  if (file.size > MAX_RECEIPT_BYTES) return { ok: false, error: "tooLarge" };
  return { ok: true, mediaType: file.type };
}

/** Whether the scanner read anything worth pre-filling from the receipt. */
export function receiptFoundAnything(res: ReceiptExtraction): boolean {
  return !!(res.merchant || res.amount != null || res.date || res.suggestedCategoryId);
}

/**
 * The date a new transaction starts on: today while the current month is on
 * screen (most entries are things that just happened), the 1st of any other
 * month being viewed, and today when no month is given.
 */
export function defaultFormDate(defaultMonth: string | undefined, now: Date = new Date()): string {
  const today = localDay(now);
  if (!defaultMonth || today.startsWith(`${defaultMonth}-`)) return today;
  return `${defaultMonth}-01`;
}

/**
 * The status a new transaction starts with, until the user picks one: money
 * that moved today or earlier is done (an expense paid, income received), a
 * later date is still planned. Recording today's coffee as planned would leave
 * it to turn overdue on its own. An invalid date stays planned.
 */
export function defaultStatus(
  type: TransactionType,
  date: Date,
  now: Date = new Date(),
): TransactionStatus {
  const day = toDateInputValue(date);
  if (!day) return TransactionStatus.PLANNED;
  return day <= localDay(now) ? getDoneStatus(type) : TransactionStatus.PLANNED;
}

/**
 * The statuses the form offers for a type: planned, or done (paid for an
 * expense, received for income). Overdue is never picked by hand: it follows
 * from an unpaid row whose date has passed. A row that is already overdue
 * keeps it as an option, so its select still shows what it is.
 */
export function formStatusOptions(
  type: TransactionType,
  current?: TransactionStatus,
): TransactionStatus[] {
  const options = [TransactionStatus.PLANNED, getDoneStatus(type)];
  return current === TransactionStatus.OVERDUE ? [...options, TransactionStatus.OVERDUE] : options;
}

/** The category last used for a new transaction of each type, per browser. */
export type LastCategories = Partial<Record<TransactionType, string>>;

/** Reads the stored last categories; anything but an object of ids is rejected. */
export function parseLastCategories(raw: string): LastCategories | undefined {
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
    const out: LastCategories = {};
    for (const type of Object.values(TransactionType)) {
      const id = (value as Record<string, unknown>)[type];
      if (typeof id === "string" && id) out[type] = id;
    }
    return out;
  } catch {
    return undefined;
  }
}

/** The last categories after a transaction of `type` was saved in `categoryId`. */
export function rememberCategory(
  last: LastCategories,
  type: TransactionType,
  categoryId: string,
): LastCategories {
  return { ...last, [type]: categoryId };
}

/**
 * The category a new transaction should start on, or null to leave the field
 * as it is. A category of the form's type already chosen stays; otherwise the
 * one last used for the type, while it still exists.
 */
export function categoryToPrefill(
  last: LastCategories,
  type: TransactionType,
  /** The categories of the form's type. */
  categories: ReadonlyArray<{ id: string }>,
  current: string,
): string | null {
  if (current && categories.some((c) => c.id === current)) return null;
  const id = last[type];
  return id && categories.some((c) => c.id === id) ? id : null;
}

/**
 * Form values for a new transaction. A prefill (a wishlist item just bought)
 * starts it with that title, amount, day and status instead of blank ones;
 * `recurring` starts it as a monthly series (the dialog opens its switch too).
 * Without one the amount starts empty (NaN, which the money field shows as
 * blank and the schema answers with "enter an amount"), not as a 0 to delete,
 * and the status follows the date (see `defaultStatus`).
 */
export function emptyFormValues(
  defaultType: TransactionType | undefined,
  defaultDate: string,
  prefill?: NewTransactionPrefill,
  now: Date = new Date(),
): CreateTransactionInput {
  const type = defaultType ?? TransactionType.EXPENSE;
  const date = new Date(prefill?.date ?? defaultDate);
  return {
    title: prefill?.title ?? "",
    type,
    status: prefill?.status ?? defaultStatus(type, date, now),
    amount: prefill?.amount ?? Number.NaN,
    date,
    categoryId: "",
    description: null,
    creditCardId: null,
    fundId: null,
    recurrenceEndDate: null,
    recurrenceFrequency: prefill?.recurring ? RecurrenceFrequency.MONTHLY : null,
  };
}

/** Form values for editing an existing transaction. */
export function transactionToFormValues(transaction: Transaction): CreateTransactionInput {
  return {
    title: transaction.title,
    type: transaction.type,
    status: transaction.status,
    amount: transaction.amount,
    date: new Date(transaction.date),
    categoryId: transaction.categoryId,
    description: transaction.description,
    creditCardId: transaction.creditCardId,
    fundId: transaction.fundId,
    recurrenceEndDate: null,
    recurrenceFrequency: transaction.recurrenceFrequency,
  };
}

/**
 * What the dialog sends on submit: the form values plus the parsed tags, with
 * the recurrence fields cleared unless the transaction repeats (monthly when no
 * frequency was picked).
 */
export function buildTransactionPayload(
  data: CreateTransactionInput,
  tagsInput: string,
  isRecurring: boolean,
): CreateTransactionInput {
  return {
    ...data,
    tags: parseTags(tagsInput),
    recurrenceEndDate: isRecurring ? data.recurrenceEndDate : null,
    recurrenceFrequency: isRecurring
      ? (data.recurrenceFrequency ?? RecurrenceFrequency.MONTHLY)
      : null,
  };
}
