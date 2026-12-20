import { Controller, Post, Body } from "@nestjs/common";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { ZodValidationPipe } from "../../../../infrastructure/pipes/zod-validation.pipe";
import { createFeedbackSchema, type CreateFeedbackInput } from "@arcula/shared-validators";
import { CreateFeedbackUseCase } from "../../application/commands/create-feedback.use-case";

@Controller("feedback")
export class FeedbackController {
  constructor(private readonly createFeedback: CreateFeedbackUseCase) {}

  @Post()
  create(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(createFeedbackSchema)) body: CreateFeedbackInput,
  ) {
    return this.createFeedback.execute(userId, body);
  }
}
