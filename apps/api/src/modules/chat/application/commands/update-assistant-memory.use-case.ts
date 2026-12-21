import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { AssistantMemory } from "@arcula/shared-types";
import type { UpdateAssistantMemoryInput } from "@arcula/shared-validators";
import {
  ASSISTANT_MEMORY_REPOSITORY,
  type IAssistantMemoryRepository,
} from "../../domain/repositories/assistant-memory.repository.interface";
import { toAssistantMemoryDto } from "../chat-dto";

@Injectable()
export class UpdateAssistantMemoryUseCase {
  constructor(
    @Inject(ASSISTANT_MEMORY_REPOSITORY)
    private readonly memories: IAssistantMemoryRepository,
  ) {}

  async execute(
    id: string,
    userId: string,
    input: UpdateAssistantMemoryInput,
  ): Promise<AssistantMemory> {
    const existing = await this.memories.findAllByUserId(userId);
    if (!existing.some((m) => m.id === id)) throw new NotFoundException("Memory not found");

    const updated = await this.memories.update(id, userId, input);
    if (!updated) throw new NotFoundException("Memory not found");
    return toAssistantMemoryDto(updated);
  }
}
