import { z } from "zod";
import { MAX_MONEY } from "./limits";

// Messages the goal forms show are keys of the web's `validation` namespace
// (both catalogs), as in transaction.ts: FieldError translates them, so a
// pt-BR form never shows English.

// An emptied money field arrives as NaN, so it gets the same message as a zero.
const positiveAmount = z
  .number({ invalid_type_error: "amountPositive", required_error: "amountPositive" })
  .positive("amountPositive")
  .max(MAX_MONEY, "amountTooHigh");

// A goal may start at zero: the opening amount is what is already saved, and
// often nothing is. Only a negative or an emptied (NaN) field is refused.
const openingAmount = z
  .number({ invalid_type_error: "amountRequired", required_error: "amountRequired" })
  .nonnegative("valueNotNegative")
  .max(MAX_MONEY, "amountTooHigh");

// A cleared date input arrives as an invalid Date.
const requiredDate = z.coerce.date({ errorMap: () => ({ message: "dateRequired" }) });

export const createFundSchema = z.object({
  name: z.string().min(1, "nameRequired").max(100, "titleTooLong"),
  description: z.string().max(500).nullable().optional(),
  amount: openingAmount,
  targetAmount: z
    .number({ invalid_type_error: "targetPositive" })
    .positive("targetPositive")
    .max(MAX_MONEY, "amountTooHigh")
    .nullable()
    .optional(),
  deadline: z.coerce.date().nullable().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  date: requiredDate,
});

export const updateFundSchema = createFundSchema.partial().extend({
  isPlanned: z.boolean().optional(),
});

export const createFundContributionSchema = z.object({
  amount: positiveAmount,
  date: requiredDate,
  description: z.string().max(500).nullable().optional(),
  isPlanned: z.boolean().default(false),
});

export type CreateFundInput = z.infer<typeof createFundSchema>;
export type UpdateFundInput = z.infer<typeof updateFundSchema>;
export type CreateFundContributionInput = z.infer<typeof createFundContributionSchema>;
