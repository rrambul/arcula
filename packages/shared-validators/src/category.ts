import { z } from "zod";
import { CategoryType } from "@arcula/shared-types";

// Validation messages are keys of the web's `validation` namespace, as in
// budget-group.ts.
export const createCategorySchema = z.object({
  name: z.string().trim().min(1, "nameRequired").max(50, "nameTooLong"),
  type: z.nativeEnum(CategoryType),
  icon: z.string().max(50).nullable().optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "invalidHexColor")
    .nullable()
    .optional(),
});

export const updateCategorySchema = createCategorySchema.partial();

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
