import { ChatMessageEntity, ChatThreadEntity } from "../../domain/entities/chat-thread.entity";
import {
  AssistantMemoryEntity,
  type AssistantMemoryKindValue,
} from "../../domain/entities/assistant-memory.entity";

interface RawChatMessage {
  id: string;
  userId: string;
  threadId: string;
  role: string;
  content: string;
  createdAt: Date;
}

interface RawChatThread {
  id: string;
  userId: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
  messages?: RawChatMessage[];
  _count?: { messages: number };
}

interface RawAssistantMemory {
  id: string;
  userId: string;
  kind: string;
  content: string;
  sourceThreadId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export const ChatMessageMapper = {
  toDomain: (raw: RawChatMessage): ChatMessageEntity => {
    return new ChatMessageEntity({
      id: raw.id,
      userId: raw.userId,
      threadId: raw.threadId,
      role: raw.role === "ASSISTANT" ? "ASSISTANT" : "USER",
      content: raw.content,
      createdAt: raw.createdAt,
    });
  },
};

export const ChatThreadMapper = {
  toDomain: (raw: RawChatThread): ChatThreadEntity => {
    const messages = (raw.messages ?? []).map(ChatMessageMapper.toDomain);
    const last = messages[messages.length - 1];
    return new ChatThreadEntity(
      {
        id: raw.id,
        userId: raw.userId,
        title: raw.title,
        messageCount: raw._count?.messages ?? messages.length,
        lastMessage: last?.content ?? null,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      messages,
    );
  },
};

export const AssistantMemoryMapper = {
  toDomain: (raw: RawAssistantMemory): AssistantMemoryEntity => {
    return new AssistantMemoryEntity({
      id: raw.id,
      userId: raw.userId,
      kind: raw.kind as AssistantMemoryKindValue,
      content: raw.content,
      sourceThreadId: raw.sourceThreadId,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  },
};
