import type {
  AssistantMemoryEntity,
  AssistantMemoryKindValue,
} from "../entities/assistant-memory.entity";

export const ASSISTANT_MEMORY_REPOSITORY = Symbol("IAssistantMemoryRepository");

export interface IAssistantMemoryRepository {
  findAllByUserId(userId: string): Promise<AssistantMemoryEntity[]>;
  create(data: {
    userId: string;
    kind: AssistantMemoryKindValue;
    content: string;
    sourceThreadId: string | null;
  }): Promise<AssistantMemoryEntity>;
  /** Writes many memories in one query. */
  createMany(
    rows: Array<{
      userId: string;
      kind: AssistantMemoryKindValue;
      content: string;
      sourceThreadId: string | null;
    }>,
  ): Promise<void>;
  update(
    id: string,
    userId: string,
    data: Partial<{ kind: AssistantMemoryKindValue; content: string }>,
  ): Promise<AssistantMemoryEntity | null>;
  delete(id: string, userId: string): Promise<boolean>;
  /** Drops the oldest memories so the user keeps at most `limit` of them. */
  pruneToLimit(userId: string, limit: number): Promise<void>;
}
