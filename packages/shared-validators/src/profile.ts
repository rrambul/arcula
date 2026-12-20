import { z } from "zod";

export const updateProfileSchema = z.object({
  displayName: z.string().min(1).max(100).optional(),
  currency: z.string().length(3).optional(),
  onboardedAt: z.coerce.date().nullable().optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
