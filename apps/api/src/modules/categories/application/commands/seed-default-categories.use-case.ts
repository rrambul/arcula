import { Inject, Injectable } from "@nestjs/common";
import { getDefaultCategories } from "@arcula/shared-utils";
import {
  CATEGORY_REPOSITORY,
  type ICategoryRepository,
} from "../../domain/repositories/category.repository.interface";

@Injectable()
export class SeedDefaultCategoriesUseCase {
  constructor(
    @Inject(CATEGORY_REPOSITORY)
    private readonly categoryRepo: ICategoryRepository,
  ) {}

  async execute(userId: string, locale?: string): Promise<void> {
    const existing = await this.categoryRepo.findAllByUserId(userId);
    if (existing.length > 0) return;

    await this.categoryRepo.createMany(
      getDefaultCategories(locale).map((cat) => ({
        userId,
        name: cat.name,
        type: cat.type,
        icon: cat.icon,
        color: cat.color,
        starterKey: cat.key,
      })),
    );
  }
}
