import { z } from "zod";
import { FeedbackType } from "@arcula/shared-types";

export const createFeedbackSchema = z.object({
  type: z.nativeEnum(FeedbackType),
  message: z.string().trim().min(1, "Message is required").max(2000),
  pageUrl: z.string().max(500).nullable().optional(),
  appVersion: z.string().max(20).nullable().optional(),
  userAgent: z.string().max(500).nullable().optional(),
});

export type CreateFeedbackInput = z.infer<typeof createFeedbackSchema>;
