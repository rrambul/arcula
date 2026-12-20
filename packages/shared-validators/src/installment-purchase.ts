import { z } from "zod";
import { MAX_INSTALLMENTS, MAX_MONEY } from "./limits";
import { TransactionStatus } from "@arcula/shared-types";

const optionalUuid = z
  .union([z.string().uuid(), z.literal("")])
  .transform((val) => (val === "" ? null : val))
  .nullable()
  .optional();

export const createInstallmentPurchaseSchema = z.object({
  creditCardId: optionalUuid,
  fundId: optionalUuid,
  title: z.string().min(1, "Title is required").max(100),
  description: z.string().max(500).nullable().optional(),
  totalAmount: z.number().positive("Total amount must be positive").max(MAX_MONEY),
  numInstallments: z
    .number()
    .int()
    .min(1, "Minimum 1 installment")
    .max(MAX_INSTALLMENTS, `Maximum ${MAX_INSTALLMENTS} installments`),
  firstInstallmentDate: z.coerce.date(),
  categoryId: z.string().uuid("Invalid category ID"),
  /** When true, installments dated before today are created as PAID instead of PLANNED. */
  markElapsedAsPaid: z.boolean().optional(),
  /**
   * A purchase the user is only considering. The parcelas are generated exactly
   * as they are for a real purchase, so every report answers "what happens if I
   * buy this"; `markElapsedAsPaid` is ignored because nothing has been paid yet.
   */
  isPlanned: z.boolean().optional(),
});

export const updateInstallmentPurchaseSchema = z.object({
  title: z.string().min(1, "Title is required").max(100).optional(),
  description: z.string().max(500).nullable().optional(),
  totalAmount: z.number().positive("Total amount must be positive").max(MAX_MONEY).optional(),
  creditCardId: optionalUuid,
  fundId: optionalUuid,
  categoryId: z.string().uuid("Invalid category ID").optional(),
  isPlanned: z.boolean().optional(),
});

/**
 * Turning a considered purchase into a real one. The date is optional because
 * plans slip: you budget for March and buy in April, and re-anchoring is kinder
 * than deleting and recreating the whole plan.
 */
export const confirmInstallmentPurchaseSchema = z.object({
  firstInstallmentDate: z.coerce.date().optional(),
  markElapsedAsPaid: z.boolean().optional(),
});

/**
 * Which parcelas of a purchase an operation applies to. Every field narrows the
 * set; omitting all of them means every parcela of the purchase. The purchase id
 * and the user id are always applied on top, so a selector can never reach rows
 * outside the plan being edited.
 */
export const installmentTransactionSelectorSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(MAX_INSTALLMENTS).optional(),
  fromInstallment: z.number().int().min(1).max(MAX_INSTALLMENTS).optional(),
  toInstallment: z.number().int().min(1).max(MAX_INSTALLMENTS).optional(),
  statuses: z.array(z.nativeEnum(TransactionStatus)).min(1).max(4).optional(),
});

export const bulkUpdateInstallmentTransactionsSchema = z
  .object({
    select: installmentTransactionSelectorSchema.optional(),
    patch: z
      .object({
        categoryId: z.string().uuid("Invalid category ID").optional(),
        creditCardId: optionalUuid,
        fundId: optionalUuid,
        status: z.nativeEnum(TransactionStatus).optional(),
        description: z.string().max(500).nullable().optional(),
        tags: z.array(z.string().min(1).max(30)).max(10).optional(),
      })
      .refine((v) => Object.keys(v).length > 0, {
        message: "Nothing to change",
      }),
  })
  .refine(
    (v) =>
      v.select?.fromInstallment === undefined ||
      v.select.toInstallment === undefined ||
      v.select.fromInstallment <= v.select.toInstallment,
    {
      message: "fromInstallment must not be greater than toInstallment",
      path: ["select", "toInstallment"],
    },
  );

export const bulkDeleteInstallmentTransactionsSchema = z.object({
  select: installmentTransactionSelectorSchema.optional(),
});

/**
 * Rebuilds the unpaid tail of a plan. Paid parcelas are never moved or re-priced,
 * so the schedule stays honest about money that has already left the account.
 */
export const rescheduleInstallmentPurchaseSchema = z
  .object({
    firstInstallmentDate: z.coerce.date().optional(),
    numInstallments: z.number().int().min(1).max(MAX_INSTALLMENTS).optional(),
    totalAmount: z.number().positive("Total amount must be positive").max(MAX_MONEY).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to reschedule" });

export type CreateInstallmentPurchaseInput = z.infer<typeof createInstallmentPurchaseSchema>;
export type UpdateInstallmentPurchaseInput = z.infer<typeof updateInstallmentPurchaseSchema>;
export type ConfirmInstallmentPurchaseInput = z.infer<typeof confirmInstallmentPurchaseSchema>;
export type InstallmentTransactionSelector = z.infer<typeof installmentTransactionSelectorSchema>;
export type BulkUpdateInstallmentTransactionsInput = z.infer<
  typeof bulkUpdateInstallmentTransactionsSchema
>;
export type BulkDeleteInstallmentTransactionsInput = z.infer<
  typeof bulkDeleteInstallmentTransactionsSchema
>;
export type RescheduleInstallmentPurchaseInput = z.infer<
  typeof rescheduleInstallmentPurchaseSchema
>;
