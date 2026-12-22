import type { Category as PrismaCategory } from "@arcula/database";
import { CategoryEntity } from "../../domain/entities/category.entity";
import { CATEGORY_TYPE_FROM_DB } from "../../../../infrastructure/prisma/enum-mapping";

export const CategoryMapper = {
  toDomain: (raw: PrismaCategory): CategoryEntity => {
    return new CategoryEntity({
      id: raw.id,
      userId: raw.userId,
      budgetGroupId: raw.budgetGroupId,
      name: raw.name,
      type: CATEGORY_TYPE_FROM_DB[raw.type],
      icon: raw.icon,
      color: raw.color,
      starterKey: raw.starterKey,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  },
};
