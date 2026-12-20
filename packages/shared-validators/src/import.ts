import { z } from "zod";
import { MAX_MONEY } from "./limits";
import { TransactionType, TransactionStatus } from "@arcula/shared-types";
import { createCreditCardSchema } from "./credit-card";

const nullableUuid = z
  .union([z.string().uuid(), z.literal("")])
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();

/** Request body for POST /import/preview — raw CSV text + optional target card. */
export const importPreviewSchema = z.object({
  csv: z.string().min(1, "CSV is required").max(2_000_000, "File is too large"),
  creditCardId: nullableUuid,
});

/** A single reviewed row the user chose to import. */
export const importCommitRowSchema = z.object({
  categoryId: z.string().uuid("Invalid category ID"),
  title: z.string().min(1, "Title is required").max(100),
  description: z.string().max(500).nullable().optional(),
  amount: z.number().positive("Amount must be positive").max(MAX_MONEY),
  date: z.coerce.date(),
  type: z.nativeEnum(TransactionType),
  status: z.nativeEnum(TransactionStatus),
  /**
   * When both are set, create an InstallmentPurchase of `installmentTotal`
   * installments whose `installmentNumber`-th one matches this row, instead of a
   * single transaction. The full schedule is back-/forward-filled from the date.
   */
  installmentNumber: z.number().int().min(1).max(48).nullable().optional(),
  installmentTotal: z.number().int().min(2).max(48).nullable().optional(),
});

export const importCommitSchema = z.object({
  creditCardId: nullableUuid,
  /** Create a new card and attach every imported row to it. */
  newCard: createCreditCardSchema.nullable().optional(),
  rows: z.array(importCommitRowSchema).min(1, "Nothing to import").max(1000),
});

export type ImportPreviewInput = z.infer<typeof importPreviewSchema>;
export type ImportCommitRowInput = z.infer<typeof importCommitRowSchema>;
export type ImportCommitInput = z.infer<typeof importCommitSchema>;
