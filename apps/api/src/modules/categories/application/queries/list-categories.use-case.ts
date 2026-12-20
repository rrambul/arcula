import { Inject, Injectable } from "@nestjs/common";
import {
  CATEGORY_REPOSITORY,
  type ICategoryRepository,
} from "../../domain/repositories/category.repository.interface";

@Injectable()
export class ListCategoriesUseCase {
  constructor(
    @Inject(CATEGORY_REPOSITORY)
    private readonly categoryRepo: ICategoryRepository,
  ) {}

  async execute(userId: string) {
    const categories = await this.categoryRepo.findAllByUserId(userId);
    return categories.map((c) => c.toPlain());
  }
}
