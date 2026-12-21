import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type { IAssistantMemoryRepository } from "../../domain/repositories/assistant-memory.repository.interface";
import type {
  AssistantMemoryEntity,
  AssistantMemoryKindValue,
} from "../../domain/entities/assistant-memory.entity";
import { AssistantMemoryMapper } from "../mappers/chat.mapper";
import { nullIfMissing } from "../../../../infrastructure/prisma/missing-row";

@Injectable()
export class PrismaAssistantMemoryRepository implements IAssistantMemoryRepository {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async findAllByUserId(userId: string): Promise<AssistantMemoryEntity[]> {
    const records = await this.uow.client.assistantMemory.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
    return records.map(AssistantMemoryMapper.toDomain);
  }

  async create(data: {
    userId: string;
    kind: AssistantMemoryKindValue;
    content: string;
    sourceThreadId: string | null;
  }): Promise<AssistantMemoryEntity> {
    const record = await this.uow.client.assistantMemory.create({ data });
    return AssistantMemoryMapper.toDomain(record);
  }

  async createMany(
    rows: Array<{
      userId: string;
      kind: AssistantMemoryKindValue;
      content: string;
      sourceThreadId: string | null;
    }>,
  ): Promise<void> {
    await this.uow.client.assistantMemory.createMany({ data: rows });
  }

  async update(
    id: string,
    userId: string,
    data: Partial<{ kind: AssistantMemoryKindValue; content: string }>,
  ): Promise<AssistantMemoryEntity | null> {
    const record = await nullIfMissing(
      this.uow.client.assistantMemory.update({ where: { id, userId }, data }),
    );
    return record && AssistantMemoryMapper.toDomain(record);
  }

  async delete(id: string, userId: string): Promise<boolean> {
    return (
      (await nullIfMissing(this.uow.client.assistantMemory.delete({ where: { id, userId } }))) !==
      null
    );
  }

  async pruneToLimit(userId: string, limit: number): Promise<void> {
    const stale = await this.uow.client.assistantMemory.findMany({
      where: { userId },
      // A batch from createMany shares one createdAt, so the id breaks the tie:
      // without it, which of the batch survives the cut changes between runs.
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: limit,
      select: { id: true },
    });
    if (stale.length === 0) return;
    await this.uow.client.assistantMemory.deleteMany({
      where: { userId, id: { in: stale.map((m) => m.id) } },
    });
  }
}
