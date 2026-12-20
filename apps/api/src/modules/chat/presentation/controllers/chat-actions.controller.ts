import { Controller, Get, Param, ParseUUIDPipe, Post, Query } from "@nestjs/common";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { normalizeLocale } from "../../../../infrastructure/i18n/locale";
import { ProposalService, toProposedActionDto } from "../../application/proposals/proposal.service";

/**
 * Approve or decline a write the assistant proposed.
 *
 * Both endpoints take an id and nothing else. There is deliberately no request
 * body: the payload that will execute lives server-side, so there is nothing
 * for a caller to alter between seeing the confirmation card and approving it.
 */
@Controller("chat/actions")
export class ChatActionsController {
  constructor(private readonly proposals: ProposalService) {}

  @Get()
  async list(
    @CurrentUserId() userId: string,
    @Query("threadId", new ParseUUIDPipe({ optional: true })) threadId?: string,
  ) {
    const rows = await this.proposals.listPending(userId, threadId);
    return rows.map(toProposedActionDto);
  }

  @Post(":id/confirm")
  async confirm(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUserId() userId: string,
    @Query("locale") locale?: string,
  ) {
    const row = await this.proposals.confirm(userId, id, normalizeLocale(locale));
    return toProposedActionDto(row);
  }

  @Post(":id/reject")
  async reject(@Param("id", ParseUUIDPipe) id: string, @CurrentUserId() userId: string) {
    const row = await this.proposals.reject(userId, id);
    return toProposedActionDto(row);
  }
}
