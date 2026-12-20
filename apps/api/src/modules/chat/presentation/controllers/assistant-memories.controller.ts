import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from "@nestjs/common";
import {
  createAssistantMemorySchema,
  updateAssistantMemorySchema,
  type CreateAssistantMemoryInput,
  type UpdateAssistantMemoryInput,
} from "@arcula/shared-validators";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { ZodValidationPipe } from "../../../../infrastructure/pipes/zod-validation.pipe";
import { ListAssistantMemoriesUseCase } from "../../application/queries/list-assistant-memories.use-case";
import { CreateAssistantMemoryUseCase } from "../../application/commands/create-assistant-memory.use-case";
import { UpdateAssistantMemoryUseCase } from "../../application/commands/update-assistant-memory.use-case";
import { DeleteAssistantMemoryUseCase } from "../../application/commands/delete-assistant-memory.use-case";

@Controller("chat/memories")
export class AssistantMemoriesController {
  constructor(
    private readonly listUseCase: ListAssistantMemoriesUseCase,
    private readonly createUseCase: CreateAssistantMemoryUseCase,
    private readonly updateUseCase: UpdateAssistantMemoryUseCase,
    private readonly deleteUseCase: DeleteAssistantMemoryUseCase,
  ) {}

  @Get()
  list(@CurrentUserId() userId: string) {
    return this.listUseCase.execute(userId);
  }

  @Post()
  create(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(createAssistantMemorySchema)) body: CreateAssistantMemoryInput,
  ) {
    return this.createUseCase.execute(userId, body);
  }

  @Patch(":id")
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(updateAssistantMemorySchema)) body: UpdateAssistantMemoryInput,
  ) {
    return this.updateUseCase.execute(id, userId, body);
  }

  @Delete(":id")
  async delete(@Param("id", ParseUUIDPipe) id: string, @CurrentUserId() userId: string) {
    await this.deleteUseCase.execute(id, userId);
    return { success: true };
  }
}
