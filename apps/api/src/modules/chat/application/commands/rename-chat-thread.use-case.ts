import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { ChatThread } from "@arcula/shared-types";
import {
  CHAT_THREAD_REPOSITORY,
  type IChatThreadRepository,
} from "../../domain/repositories/chat-thread.repository.interface";
import { toChatThreadDto } from "../chat-dto";

@Injectable()
export class RenameChatThreadUseCase {
  constructor(
    @Inject(CHAT_THREAD_REPOSITORY)
    private readonly threads: IChatThreadRepository,
  ) {}

  async execute(id: string, userId: string, title: string): Promise<ChatThread> {
    if (!(await this.threads.exists(id, userId))) {
      throw new NotFoundException("Conversation not found");
    }
    const updated = await this.threads.rename(id, userId, title);
    if (!updated) throw new NotFoundException("Conversation not found");
    return toChatThreadDto(updated);
  }
}
