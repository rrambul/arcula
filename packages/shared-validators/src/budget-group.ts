import { z } from "zod";
import { MAX_ID_LIST, MAX_MONEY, MONTH_REGEX } from "./limits";
import { BudgetGroupSource } from "@arcula/shared-types";

// Validation messages are keys of the web's `validation` namespace (both
// catalogs): the web's FieldError translates them, so a pt-BR form never
// shows English. The API answers them as they are, under `errors`.

/** A money field: a number above zero. An emptied field arrives as NaN, so it gets the same message. */
const positiveMoney = z
  .number({ invalid_type_error: "amountPositive", required_error: "amountPositive" })
  .positive("amountPositive")
  .max(MAX_MONEY, "amountTooHigh");

export const createBudgetGroupSchema = z.object({
  name: z.string().trim().min(1, "nameRequired").max(50, "nameTooLong"),
  icon: z.string().max(50).nullable().optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "invalidHexColor")
    .nullable()
    .optional(),
  monthlyTarget: positiveMoney,
  sourceType: z.nativeEnum(BudgetGroupSource).optional().default(BudgetGroupSource.CATEGORIES),
  /** Share of expected income (0–100) that resolves the month's target; INVESTMENTS only. */
  incomePct: z
    .number({ invalid_type_error: "sharePositive" })
    .positive("sharePositive")
    .max(100, "shareMax")
    .nullable()
    .optional(),
  /** Extra aporte wanted when the month has slack; INVESTMENTS only. */
  stretchTarget: positiveMoney.nullable().optional(),
});

export const updateBudgetGroupSchema = createBudgetGroupSchema.partial();

export const assignCategoriesSchema = z.object({
  categoryIds: z.array(z.string().uuid()).max(MAX_ID_LIST),
});

export const assignInvestmentsSchema = z.object({
  investmentIds: z.array(z.string().uuid()).max(MAX_ID_LIST),
});

export const assignFundsSchema = z.object({
  fundIds: z.array(z.string().uuid()).max(MAX_ID_LIST),
});

/** Upsert a per-month target override for a budget group. */
export const setBudgetGroupMonthlyTargetSchema = z.object({
  month: z.string().regex(MONTH_REGEX, "monthFormat"),
  amount: positiveMoney,
});

export type CreateBudgetGroupInput = z.infer<typeof createBudgetGroupSchema>;
export type UpdateBudgetGroupInput = z.infer<typeof updateBudgetGroupSchema>;
export type AssignCategoriesInput = z.infer<typeof assignCategoriesSchema>;
export type AssignInvestmentsInput = z.infer<typeof assignInvestmentsSchema>;
export type AssignFundsInput = z.infer<typeof assignFundsSchema>;
export type SetBudgetGroupMonthlyTargetInput = z.infer<typeof setBudgetGroupMonthlyTargetSchema>;
