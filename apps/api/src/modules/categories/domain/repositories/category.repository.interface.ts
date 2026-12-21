import type { CategoryEntity } from "../entities/category.entity";
import type { CategoryType } from "@arcula/shared-types";

export interface ICategoryRepository {
  findAllByUserId(userId: string): Promise<CategoryEntity[]>;
  findByIdAndUserId(id: string, userId: string): Promise<CategoryEntity | null>;
  findByUserIdAndType(userId: string, type: CategoryType): Promise<CategoryEntity[]>;
  create(data: {
    userId: string;
    name: string;
    type: CategoryType;
    icon: string | null;
    color: string | null;
  }): Promise<CategoryEntity>;
  update(
    id: string,
    userId: string,
    data: Partial<{
      name: string;
      type: CategoryType;
      icon: string | null;
      color: string | null;
      budgetGroupId: null;
    }>,
  ): Promise<CategoryEntity | null>;
  delete(id: string, userId: string): Promise<boolean>;
  createMany(
    data: Array<{
      userId: string;
      name: string;
      type: CategoryType;
      icon: string | null;
      color: string | null;
    }>,
  ): Promise<void>;
}

export const CATEGORY_REPOSITORY = Symbol("ICategoryRepository");
