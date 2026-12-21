import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  AppendMessagesData,
  IChatThreadRepository,
} from "../../domain/repositories/chat-thread.repository.interface";
import type { ChatThreadEntity } from "../../domain/entities/chat-thread.entity";
import { ChatThreadMapper } from "../mappers/chat.mapper";
import { nullIfMissing } from "../../../../infrastructure/prisma/missing-row";

@Injectable()
export class PrismaChatThreadRepository implements IChatThreadRepository {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async findAllByUserId(userId: string): Promise<ChatThreadEntity[]> {
    // Only the newest message is loaded — the mapper reads it as the list preview.
    const records = await this.uow.client.chatThread.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      include: {
        _count: { select: { messages: true } },
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    });
    return records.map(ChatThreadMapper.toDomain);
  }

  async findByIdWithMessages(id: string, userId: string): Promise<ChatThreadEntity | null> {
    const record = await this.uow.client.chatThread.findFirst({
      where: { id, userId },
      include: {
        _count: { select: { messages: true } },
        messages: { orderBy: { createdAt: "asc" } },
      },
    });
    return record ? ChatThreadMapper.toDomain(record) : null;
  }

  async create(data: { userId: string; title: string }): Promise<ChatThreadEntity> {
    const record = await this.uow.client.chatThread.create({
      data,
      include: { _count: { select: { messages: true } } },
    });
    return ChatThreadMapper.toDomain(record);
  }

  async rename(id: string, userId: string, title: string): Promise<ChatThreadEntity | null> {
    const record = await nullIfMissing(
      this.uow.client.chatThread.update({
        where: { id, userId },
        data: { title },
        include: { _count: { select: { messages: true } } },
      }),
    );
    return record && ChatThreadMapper.toDomain(record);
  }

  async delete(id: string, userId: string): Promise<boolean> {
    return (
      (await nullIfMissing(this.uow.client.chatThread.delete({ where: { id, userId } }))) !== null
    );
  }

  async appendMessages({ userId, threadId, messages }: AppendMessagesData): Promise<void> {
    await this.uow.batch((db) => [
      db.chatMessage.createMany({
        data: messages.map((m) => ({ userId, threadId, role: m.role, content: m.content })),
      }),
      db.chatThread.update({
        where: { id: threadId, userId },
        data: { updatedAt: new Date() },
      }),
    ]);
  }

  async exists(id: string, userId: string): Promise<boolean> {
    const count = await this.uow.client.chatThread.count({ where: { id, userId } });
    return count > 0;
  }
}
