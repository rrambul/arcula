import type { BudgetGroup } from "@prisma/client";
import { BudgetGroupEntity } from "../../domain/entities/budget-group.entity";

type BudgetGroupWithRelations = BudgetGroup & {
  categories?: { id: string }[];
  investments?: { id: string }[];
  funds?: { id: string }[];
};

export const BudgetGroupMapper = {
  toDomain: (raw: BudgetGroupWithRelations): BudgetGroupEntity => {
    return new BudgetGroupEntity({
      id: raw.id,
      userId: raw.userId,
      name: raw.name,
      icon: raw.icon,
      color: raw.color,
      monthlyTarget: Number(raw.monthlyTarget),
      incomePct: raw.incomePct == null ? null : Number(raw.incomePct),
      stretchTarget: raw.stretchTarget == null ? null : Number(raw.stretchTarget),
      sourceType: raw.sourceType,
      position: raw.position,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
      categoryIds: raw.categories?.map((c) => c.id) ?? [],
      investmentIds: raw.investments?.map((i) => i.id) ?? [],
      fundIds: raw.funds?.map((f) => f.id) ?? [],
    });
  },
};
