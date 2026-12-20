import { Inject, Injectable } from "@nestjs/common";
import type { AssistantMemory } from "@arcula/shared-types";
import type { CreateAssistantMemoryInput } from "@arcula/shared-validators";
import {
  ASSISTANT_MEMORY_REPOSITORY,
  type IAssistantMemoryRepository,
} from "../../domain/repositories/assistant-memory.repository.interface";
import { toAssistantMemoryDto } from "../chat-dto";
import { MAX_MEMORIES_PER_USER } from "../memory-limits";

@Injectable()
export class CreateAssistantMemoryUseCase {
  constructor(
    @Inject(ASSISTANT_MEMORY_REPOSITORY)
    private readonly memories: IAssistantMemoryRepository,
  ) {}

  async execute(userId: string, input: CreateAssistantMemoryInput): Promise<AssistantMemory> {
    const created = await this.memories.create({
      userId,
      kind: input.kind,
      content: input.content,
      sourceThreadId: null,
    });
    await this.memories.pruneToLimit(userId, MAX_MEMORIES_PER_USER);
    return toAssistantMemoryDto(created);
  }
}
