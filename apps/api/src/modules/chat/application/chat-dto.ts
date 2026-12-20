import type { AssistantMemory, ChatThread, ChatThreadDetail } from "@arcula/shared-types";
import type { ChatThreadEntity } from "../domain/entities/chat-thread.entity";
import type { AssistantMemoryEntity } from "../domain/entities/assistant-memory.entity";

/** Shapes domain entities into the JSON contract in shared-types (dates as ISO strings). */
export function toChatThreadDto(thread: ChatThreadEntity): ChatThread {
  return {
    id: thread.id,
    title: thread.title,
    messageCount: thread.messageCount,
    lastMessage: thread.lastMessage,
    createdAt: thread.createdAt.toISOString(),
    updatedAt: thread.updatedAt.toISOString(),
  };
}

export function toChatThreadDetailDto(
  thread: ChatThreadEntity,
): Omit<ChatThreadDetail, "pendingActions"> {
  return {
    ...toChatThreadDto(thread),
    messages: thread.messages.map((m) => ({
      role: m.role === "ASSISTANT" ? ("assistant" as const) : ("user" as const),
      content: m.content,
    })),
  };
}

export function toAssistantMemoryDto(memory: AssistantMemoryEntity): AssistantMemory {
  return {
    id: memory.id,
    kind: memory.kind,
    content: memory.content,
    sourceThreadId: memory.sourceThreadId,
    createdAt: memory.createdAt.toISOString(),
    updatedAt: memory.updatedAt.toISOString(),
  };
}
