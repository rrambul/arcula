import { z } from "zod";
import { MAX_MONEY, MONTH_REGEX } from "./limits";

export const createCreditCardSchema = z.object({
  name: z.string().min(1, "Name is required").max(50),
  brand: z.string().max(30).nullable().optional(),
  creditLimit: z.number().positive("Credit limit must be positive").max(MAX_MONEY),
  closingDay: z.number().int().min(1).max(31),
  dueDay: z.number().int().min(1).max(31),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Invalid hex color")
    .nullable()
    .optional(),
  icon: z.string().max(50).nullable().optional(),
});

export const updateCreditCardSchema = createCreditCardSchema.partial();

export type CreateCreditCardInput = z.infer<typeof createCreditCardSchema>;
export type UpdateCreditCardInput = z.infer<typeof updateCreditCardSchema>;

/** `GET /credit-cards/statements`: the statements that close in `month`. */
export const creditCardStatementsQuerySchema = z.object({
  month: z.string().regex(MONTH_REGEX, "Format: YYYY-MM"),
});

export type CreditCardStatementsQuery = z.infer<typeof creditCardStatementsQuerySchema>;
