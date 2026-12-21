import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  ASSISTANT_MEMORY_REPOSITORY,
  type IAssistantMemoryRepository,
} from "../../domain/repositories/assistant-memory.repository.interface";

@Injectable()
export class DeleteAssistantMemoryUseCase {
  constructor(
    @Inject(ASSISTANT_MEMORY_REPOSITORY)
    private readonly memories: IAssistantMemoryRepository,
  ) {}

  async execute(id: string, userId: string): Promise<void> {
    const existing = await this.memories.findAllByUserId(userId);
    if (!existing.some((m) => m.id === id)) throw new NotFoundException("Memory not found");
    if (!(await this.memories.delete(id, userId))) throw new NotFoundException("Memory not found");
  }
}
