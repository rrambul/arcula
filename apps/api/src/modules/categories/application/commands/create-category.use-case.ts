import { Inject, Injectable } from "@nestjs/common";
import type { CreateCategoryInput } from "@arcula/shared-validators";
import {
  CATEGORY_REPOSITORY,
  type ICategoryRepository,
} from "../../domain/repositories/category.repository.interface";

@Injectable()
export class CreateCategoryUseCase {
  constructor(
    @Inject(CATEGORY_REPOSITORY)
    private readonly categoryRepo: ICategoryRepository,
  ) {}

  async execute(userId: string, input: CreateCategoryInput) {
    const category = await this.categoryRepo.create({
      userId,
      name: input.name,
      type: input.type,
      icon: input.icon ?? null,
      color: input.color ?? null,
    });
    return category.toPlain();
  }
}
