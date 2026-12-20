import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { ChatThreadDetail } from "@arcula/shared-types";
import {
  CHAT_THREAD_REPOSITORY,
  type IChatThreadRepository,
} from "../../domain/repositories/chat-thread.repository.interface";
import { toChatThreadDetailDto } from "../chat-dto";
import { ProposalService, toProposedActionDto } from "../proposals/proposal.service";

@Injectable()
export class GetChatThreadUseCase {
  constructor(
    @Inject(CHAT_THREAD_REPOSITORY)
    private readonly threads: IChatThreadRepository,
    private readonly proposals: ProposalService,
  ) {}

  async execute(id: string, userId: string): Promise<ChatThreadDetail> {
    const thread = await this.threads.findByIdWithMessages(id, userId);
    if (!thread) throw new NotFoundException("Conversation not found");
    // Reopening a conversation must resurface anything still awaiting approval,
    // otherwise a live proposal has no card anywhere to act on.
    const pending = await this.proposals.listPending(userId, id);
    return { ...toChatThreadDetailDto(thread), pendingActions: pending.map(toProposedActionDto) };
  }
}
