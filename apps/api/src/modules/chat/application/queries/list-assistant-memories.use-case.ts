import { Inject, Injectable } from "@nestjs/common";
import type { AssistantMemory } from "@arcula/shared-types";
import {
  ASSISTANT_MEMORY_REPOSITORY,
  type IAssistantMemoryRepository,
} from "../../domain/repositories/assistant-memory.repository.interface";
import { toAssistantMemoryDto } from "../chat-dto";

@Injectable()
export class ListAssistantMemoriesUseCase {
  constructor(
    @Inject(ASSISTANT_MEMORY_REPOSITORY)
    private readonly memories: IAssistantMemoryRepository,
  ) {}

  async execute(userId: string): Promise<AssistantMemory[]> {
    const records = await this.memories.findAllByUserId(userId);
    return records.map(toAssistantMemoryDto);
  }
}
