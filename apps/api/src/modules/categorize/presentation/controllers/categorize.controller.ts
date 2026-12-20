import { Controller, Post, Body } from "@nestjs/common";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { ZodValidationPipe } from "../../../../infrastructure/pipes/zod-validation.pipe";
import { suggestCategorySchema, type SuggestCategoryInput } from "@arcula/shared-validators";
import { SuggestCategoryUseCase } from "../../application/queries/suggest-category.use-case";

@Controller("categorize")
export class CategorizeController {
  constructor(private readonly suggestCategory: SuggestCategoryUseCase) {}

  @Post()
  suggest(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(suggestCategorySchema)) body: SuggestCategoryInput,
  ) {
    return this.suggestCategory.execute(userId, body);
  }
}
