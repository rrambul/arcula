import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  CHAT_THREAD_REPOSITORY,
  type IChatThreadRepository,
} from "../../domain/repositories/chat-thread.repository.interface";
import { ProposalService } from "../proposals/proposal.service";

@Injectable()
export class DeleteChatThreadUseCase {
  constructor(
    @Inject(CHAT_THREAD_REPOSITORY)
    private readonly threads: IChatThreadRepository,
    private readonly proposals: ProposalService,
  ) {}

  async execute(id: string, userId: string): Promise<void> {
    if (!(await this.threads.exists(id, userId))) {
      throw new NotFoundException("Conversation not found");
    }
    // Discarding the conversation has to discard the writes it queued too.
    // The thread link is SetNull, so any action left PENDING here would survive
    // with no card anywhere to show it while staying confirmable.
    await this.proposals.rejectPendingForThread(userId, id);
    if (!(await this.threads.delete(id, userId)))
      throw new NotFoundException("Conversation not found");
  }
}
