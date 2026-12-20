import { Inject, Injectable } from "@nestjs/common";
import type { ChatThread } from "@arcula/shared-types";
import {
  CHAT_THREAD_REPOSITORY,
  type IChatThreadRepository,
} from "../../domain/repositories/chat-thread.repository.interface";
import { toChatThreadDto } from "../chat-dto";

@Injectable()
export class ListChatThreadsUseCase {
  constructor(
    @Inject(CHAT_THREAD_REPOSITORY)
    private readonly threads: IChatThreadRepository,
  ) {}

  async execute(userId: string): Promise<ChatThread[]> {
    const records = await this.threads.findAllByUserId(userId);
    return records.map(toChatThreadDto);
  }
}
