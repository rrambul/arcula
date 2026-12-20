import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch } from "@nestjs/common";
import { renameChatThreadSchema, type RenameChatThreadInput } from "@arcula/shared-validators";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { ZodValidationPipe } from "../../../../infrastructure/pipes/zod-validation.pipe";
import { ListChatThreadsUseCase } from "../../application/queries/list-chat-threads.use-case";
import { GetChatThreadUseCase } from "../../application/queries/get-chat-thread.use-case";
import { RenameChatThreadUseCase } from "../../application/commands/rename-chat-thread.use-case";
import { DeleteChatThreadUseCase } from "../../application/commands/delete-chat-thread.use-case";

@Controller("chat/threads")
export class ChatThreadsController {
  constructor(
    private readonly listUseCase: ListChatThreadsUseCase,
    private readonly getUseCase: GetChatThreadUseCase,
    private readonly renameUseCase: RenameChatThreadUseCase,
    private readonly deleteUseCase: DeleteChatThreadUseCase,
  ) {}

  @Get()
  list(@CurrentUserId() userId: string) {
    return this.listUseCase.execute(userId);
  }

  @Get(":id")
  get(@Param("id", ParseUUIDPipe) id: string, @CurrentUserId() userId: string) {
    return this.getUseCase.execute(id, userId);
  }

  @Patch(":id")
  rename(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(renameChatThreadSchema)) body: RenameChatThreadInput,
  ) {
    return this.renameUseCase.execute(id, userId, body.title);
  }

  @Delete(":id")
  async delete(@Param("id", ParseUUIDPipe) id: string, @CurrentUserId() userId: string) {
    await this.deleteUseCase.execute(id, userId);
    return { success: true };
  }
}
