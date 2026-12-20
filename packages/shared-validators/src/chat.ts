import { z } from "zod";

export const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(2000),
});

export const chatRequestSchema = z.object({
  messages: z.array(chatMessageSchema).min(1).max(40),
  /** Continue an existing conversation. Omitted for the first message of a new thread. */
  threadId: z.string().uuid().optional(),
});

export const renameChatThreadSchema = z.object({
  title: z.string().trim().min(1).max(120),
});

export const assistantMemoryKindSchema = z.enum(["GOAL", "PREFERENCE", "FACT", "CONSTRAINT"]);

export const createAssistantMemorySchema = z.object({
  kind: assistantMemoryKindSchema,
  content: z.string().trim().min(3).max(300),
});

export const updateAssistantMemorySchema = createAssistantMemorySchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export type ChatMessageInput = z.infer<typeof chatMessageSchema>;
export type ChatRequestInput = z.infer<typeof chatRequestSchema>;
export type RenameChatThreadInput = z.infer<typeof renameChatThreadSchema>;
export type CreateAssistantMemoryInput = z.infer<typeof createAssistantMemorySchema>;
export type UpdateAssistantMemoryInput = z.infer<typeof updateAssistantMemorySchema>;
