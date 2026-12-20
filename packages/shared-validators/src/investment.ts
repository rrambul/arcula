import { z } from "zod";
import { MAX_MONEY } from "./limits";
import { InvestmentType, MovementType, Liquidity, BenchmarkType } from "@arcula/shared-types";

// Messages the investment forms show are keys of the web's `validation`
// namespace (both catalogs), as in fund.ts: FieldError translates them, so a
// pt-BR form never shows English.

// An emptied money field arrives as NaN, so it gets the same message as a zero.
const positiveAmount = z
  .number({ invalid_type_error: "amountPositive", required_error: "amountPositive" })
  .positive("amountPositive")
  .max(MAX_MONEY, "amountTooHigh");

// A cleared date input arrives as an invalid Date.
const requiredDate = z.coerce.date({ errorMap: () => ({ message: "dateRequired" }) });

const nonNegative = z.number().nonnegative("valueNotNegative");

export const createInvestmentSchema = z.object({
  name: z.string().min(1, "nameRequired").max(100, "titleTooLong"),
  type: z.nativeEnum(InvestmentType),
  amount: positiveAmount,
  date: requiredDate,
  isPlanned: z.boolean().default(false),
  notes: z.string().max(500).nullable().optional(),
  currentValue: nonNegative.max(MAX_MONEY, "amountTooHigh").nullable().optional(),
  targetValue: z
    .number({ invalid_type_error: "targetPositive" })
    .positive("targetPositive")
    .max(MAX_MONEY, "amountTooHigh")
    .nullable()
    .optional(),
  institution: z.string().max(100, "titleTooLong").nullable().optional(),
  maturityDate: z.coerce.date().nullable().optional(),
  liquidity: z.nativeEnum(Liquidity).nullable().optional(),
  quantity: nonNegative.max(MAX_MONEY, "amountTooHigh").nullable().optional(),
  unitPrice: nonNegative.max(MAX_MONEY, "amountTooHigh").nullable().optional(),
  benchmarkType: z.nativeEnum(BenchmarkType).nullable().optional(),
  benchmarkValue: nonNegative.nullable().optional(),
  /**
   * Whether the opening amount lands in the month as an expense. Off for money
   * that never left the account (a cashback, a bonus): the position is tracked
   * and the month's balance stays as it was. Only read on create.
   */
  recordTransaction: z.boolean().default(true),
});

export const updateInvestmentSchema = createInvestmentSchema
  .omit({ recordTransaction: true })
  .partial();

export const createContributionSchema = z.object({
  amount: positiveAmount,
  date: requiredDate,
  isPlanned: z.boolean().default(false),
  notes: z.string().max(500).nullable().optional(),
});

/** A typed entry in an investment's movement ledger (aporte, resgate, …). */
export const createMovementSchema = z.object({
  type: z.nativeEnum(MovementType),
  amount: positiveAmount,
  date: requiredDate,
  isPlanned: z.boolean().default(false),
  notes: z.string().max(500).nullable().optional(),
  /** Whether an aporte or resgate lands in the month as an expense or income. Only read on create. */
  recordTransaction: z.boolean().default(true),
});

export const updateMovementSchema = createMovementSchema
  .omit({ recordTransaction: true })
  .partial();

/** The "update value" dialog: today's market value of a position, required there. */
export const updateInvestmentValueSchema = z.object({
  currentValue: z
    .number({ invalid_type_error: "currentValueRequired", required_error: "currentValueRequired" })
    .nonnegative("valueNotNegative")
    .max(MAX_MONEY, "amountTooHigh"),
});

export type CreateInvestmentInput = z.infer<typeof createInvestmentSchema>;
export type UpdateInvestmentInput = z.infer<typeof updateInvestmentSchema>;
export type CreateContributionInput = z.infer<typeof createContributionSchema>;
export type CreateMovementInput = z.infer<typeof createMovementSchema>;
export type UpdateMovementInput = z.infer<typeof updateMovementSchema>;
export type UpdateInvestmentValueInput = z.infer<typeof updateInvestmentValueSchema>;
