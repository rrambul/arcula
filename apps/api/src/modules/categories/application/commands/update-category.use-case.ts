import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { UpdateCategoryInput } from "@arcula/shared-validators";
import {
  CATEGORY_REPOSITORY,
  type ICategoryRepository,
} from "../../domain/repositories/category.repository.interface";

@Injectable()
export class UpdateCategoryUseCase {
  constructor(
    @Inject(CATEGORY_REPOSITORY)
    private readonly categoryRepo: ICategoryRepository,
  ) {}

  async execute(id: string, userId: string, input: UpdateCategoryInput) {
    const existing = await this.categoryRepo.findByIdAndUserId(id, userId);
    if (!existing) {
      throw new NotFoundException("Category not found");
    }

    // A system category keeps its name and type; one that becomes income
    // leaves its budget.
    const updated = await this.categoryRepo.update(id, userId, existing.edit(input));
    if (!updated) throw new NotFoundException("Category not found");

    return updated.toPlain();
  }
}
