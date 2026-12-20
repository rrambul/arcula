import { Controller, Post, Body, Query } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { ZodValidationPipe } from "../../../../infrastructure/pipes/zod-validation.pipe";
import { normalizeLocale } from "../../../../infrastructure/i18n/locale";
import { chatRequestSchema, type ChatRequestInput } from "@arcula/shared-validators";
import { AnswerChatUseCase } from "../../application/commands/answer-chat.use-case";

@Controller("chat")
export class ChatController {
  constructor(private readonly answerChat: AnswerChatUseCase) {}

  /**
   * Each call runs a tool-use loop against the smart model, so it is the most
   * expensive request in the API by far. Tighter than the global limits: a
   * person cannot type two questions a second, and twenty a minute is plenty.
   */
  @Throttle({ short: { limit: 2, ttl: 1000 }, medium: { limit: 20, ttl: 60_000 } })
  @Post()
  ask(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(chatRequestSchema)) body: ChatRequestInput,
    @Query("locale") locale?: string,
  ) {
    return this.answerChat.execute(userId, body.messages, normalizeLocale(locale), body.threadId);
  }
}
