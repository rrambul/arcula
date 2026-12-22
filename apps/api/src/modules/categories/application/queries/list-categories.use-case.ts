import { Inject, Injectable } from "@nestjs/common";
import type { AppLocale } from "../../../../shared/domain/locale";
import {
  CATEGORY_REPOSITORY,
  type ICategoryRepository,
} from "../../domain/repositories/category.repository.interface";
import { localizedRenames } from "../category-names";

@Injectable()
export class ListCategoriesUseCase {
  constructor(
    @Inject(CATEGORY_REPOSITORY)
    private readonly categoryRepo: ICategoryRepository,
  ) {}

  /**
   * The user's categories. Given the language the user reads the app in, the
   * ones the app named (system categories, starters never renamed) are first
   * renamed into it, so they read the same everywhere the name shows,
   * assistant answers and exports included.
   */
  async execute(userId: string, locale?: AppLocale) {
    let categories = await this.categoryRepo.findAllByUserId(userId);
    if (locale) {
      const renames = localizedRenames(categories, locale);
      if (renames.length > 0) {
        await this.categoryRepo.renameMany(userId, renames);
        // Read again: the list is ordered by name, and the names just changed.
        categories = await this.categoryRepo.findAllByUserId(userId);
      }
    }
    return categories.map((c) => c.toPlain());
  }
}
