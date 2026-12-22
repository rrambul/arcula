import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Headers,
  ParseUUIDPipe,
  Query,
} from "@nestjs/common";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { ZodValidationPipe } from "../../../../infrastructure/pipes/zod-validation.pipe";
import { normalizeLocale } from "../../../../infrastructure/i18n/locale";
import {
  createCategorySchema,
  updateCategorySchema,
  type CreateCategoryInput,
  type UpdateCategoryInput,
} from "@arcula/shared-validators";
import { ListCategoriesUseCase } from "../../application/queries/list-categories.use-case";
import { CreateCategoryUseCase } from "../../application/commands/create-category.use-case";
import { UpdateCategoryUseCase } from "../../application/commands/update-category.use-case";
import { DeleteCategoryUseCase } from "../../application/commands/delete-category.use-case";
import { SeedDefaultCategoriesUseCase } from "../../application/commands/seed-default-categories.use-case";
import { ListCategoryUsageUseCase } from "../../application/queries/list-category-usage.use-case";

@Controller("categories")
export class CategoriesController {
  constructor(
    private readonly listCategories: ListCategoriesUseCase,
    private readonly createCategory: CreateCategoryUseCase,
    private readonly updateCategory: UpdateCategoryUseCase,
    private readonly deleteCategory: DeleteCategoryUseCase,
    private readonly seedDefaults: SeedDefaultCategoriesUseCase,
    private readonly listUsage: ListCategoryUsageUseCase,
  ) {}

  /**
   * `?locale=` is the language the user reads the app in: starters are seeded
   * in it, and the categories the app named are renamed into it (see
   * `ListCategoriesUseCase`). Without it, starters are seeded in the
   * browser's language and nothing is renamed.
   */
  @Get()
  async findAll(
    @CurrentUserId() userId: string,
    @Headers("accept-language") acceptLanguage?: string,
    @Query("locale") locale?: string,
  ) {
    const appLocale = locale ? normalizeLocale(locale) : undefined;
    // Seed starter categories in the visitor's language (pt-BR for Brazilians).
    await this.seedDefaults.execute(userId, appLocale ?? acceptLanguage?.split(",")[0]?.trim());
    return this.listCategories.execute(userId, appLocale);
  }

  /** How many transactions each category holds, for the delete and type-change warnings. */
  @Get("usage")
  usage(@CurrentUserId() userId: string) {
    return this.listUsage.execute(userId);
  }

  @Post()
  create(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(createCategorySchema)) body: CreateCategoryInput,
  ) {
    return this.createCategory.execute(userId, body);
  }

  @Patch(":id")
  update(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateCategorySchema)) body: UpdateCategoryInput,
  ) {
    return this.updateCategory.execute(id, userId, body);
  }

  /** `?moveTo=<category id>` re-files the category's transactions there first; without it, a category in use answers 409. */
  @Delete(":id")
  remove(
    @CurrentUserId() userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("moveTo", new ParseUUIDPipe({ optional: true })) moveTo?: string,
  ) {
    return this.deleteCategory.execute(id, userId, moveTo);
  }
}
