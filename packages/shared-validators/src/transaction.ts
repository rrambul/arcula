import { z } from "zod";
import { MAX_ID_LIST, MAX_MONEY, MONTH_REGEX } from "./limits";
import { TransactionType, TransactionStatus, RecurrenceFrequency } from "@arcula/shared-types";

// Messages the transaction form shows are keys of the web's `validation`
// namespace (both catalogs), as in budget-group.ts: FieldError translates them,
// so a pt-BR form never shows English.
export const createTransactionSchema = z.object({
  categoryId: z.string().uuid("categoryRequired"),
  creditCardId: z
    .union([z.string().uuid(), z.literal("")])
    .transform((val) => (val === "" ? null : val))
    .nullable()
    .optional(),
  fundId: z
    .union([z.string().uuid(), z.literal("")])
    .transform((val) => (val === "" ? null : val))
    .nullable()
    .optional(),
  title: z.string().min(1, "titleRequired").max(100, "titleTooLong"),
  description: z.string().max(500).nullable().optional(),
  // An emptied money field arrives as NaN, so it gets the same message.
  amount: z
    .number({ invalid_type_error: "amountPositive", required_error: "amountPositive" })
    .positive("amountPositive")
    .max(MAX_MONEY, "amountTooHigh"),
  date: z.coerce.date(),
  type: z.nativeEnum(TransactionType),
  status: z.nativeEnum(TransactionStatus),
  recurrenceEndDate: z.coerce.date().nullable().optional(),
  recurrenceFrequency: z.nativeEnum(RecurrenceFrequency).nullable().optional(),
  tags: z.array(z.string().min(1).max(30)).max(10).optional(),
});

export const updateTransactionSchema = createTransactionSchema.partial();

export const transactionQuerySchema = z.object({
  month: z.string().regex(MONTH_REGEX, "Format: YYYY-MM").optional(),
  type: z.nativeEnum(TransactionType).optional(),
  categoryId: z.string().uuid().optional(),
  status: z.nativeEnum(TransactionStatus).optional(),
  /** Spending paid from one goal; without `month`, every month's. */
  fundId: z.string().uuid().optional(),
});

const monthString = z.string().regex(MONTH_REGEX, "Format: YYYY-MM");

export const copyMonthSchema = z
  .object({
    fromMonth: monthString,
    toMonth: monthString,
  })
  .refine((v) => v.fromMonth !== v.toMonth, {
    message: "Source and destination months must differ",
    path: ["toMonth"],
  });

/**
 * Sets the status of many transactions in one request — paying a card bill
 * marks every unpaid charge on the card at once. One PATCH per row tripped the
 * API rate limit (10 requests/second) as soon as a bill had more than ten charges.
 */
export const bulkUpdateTransactionStatusSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().uuid("Invalid transaction ID"),
        status: z.nativeEnum(TransactionStatus),
      }),
    )
    .min(1)
    .max(MAX_ID_LIST),
});

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;
export type TransactionQuery = z.infer<typeof transactionQuerySchema>;
export type CopyMonthInput = z.infer<typeof copyMonthSchema>;
export type BulkUpdateTransactionStatusInput = z.infer<typeof bulkUpdateTransactionStatusSchema>;
