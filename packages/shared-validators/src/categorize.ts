import { z } from "zod";
import { TransactionType } from "@arcula/shared-types";

export const suggestCategorySchema = z.object({
  title: z.string().min(1, "Title is required").max(100),
  description: z.string().max(500).nullable().optional(),
  type: z.nativeEnum(TransactionType),
});

export type SuggestCategoryInput = z.infer<typeof suggestCategorySchema>;
