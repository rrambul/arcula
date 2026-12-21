import type { ChatThreadEntity } from "../entities/chat-thread.entity";

export const CHAT_THREAD_REPOSITORY = Symbol("IChatThreadRepository");

export interface AppendMessagesData {
  userId: string;
  threadId: string;
  messages: { role: "USER" | "ASSISTANT"; content: string }[];
}

export interface IChatThreadRepository {
  findAllByUserId(userId: string): Promise<ChatThreadEntity[]>;
  /** Thread plus its full message list, oldest first. Null when it isn't the user's. */
  findByIdWithMessages(id: string, userId: string): Promise<ChatThreadEntity | null>;
  create(data: { userId: string; title: string }): Promise<ChatThreadEntity>;
  rename(id: string, userId: string, title: string): Promise<ChatThreadEntity | null>;
  delete(id: string, userId: string): Promise<boolean>;
  /** Appends messages and bumps the thread's updatedAt in one transaction. */
  appendMessages(data: AppendMessagesData): Promise<void>;
  exists(id: string, userId: string): Promise<boolean>;
}
