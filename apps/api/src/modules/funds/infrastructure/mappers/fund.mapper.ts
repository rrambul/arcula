import type { Fund as PrismaFund } from "@arcula/database";
import { FundEntity } from "../../domain/entities/fund.entity";
import type { FundContributionProps } from "../../domain/entities/fund.entity";

type PrismaFundWithContributions = PrismaFund & {
  contributions?: PrismaFund[];
};

export const FundMapper = {
  toDomain: (raw: PrismaFundWithContributions): FundEntity => {
    const contributions = raw.contributions?.map((c: PrismaFund) => toContributionProps(c, raw.id));

    const ownAmount = Number(raw.amount);
    const contributionsTotal = contributions
      ? contributions
          .filter((c: FundContributionProps) => !c.isPlanned)
          .reduce((sum: number, c: FundContributionProps) => sum + c.amount, 0)
      : 0;

    return new FundEntity({
      id: raw.id,
      userId: raw.userId,
      parentId: raw.parentId,
      name: raw.name,
      description: raw.description,
      amount: ownAmount,
      targetAmount: raw.targetAmount != null ? Number(raw.targetAmount) : null,
      deadline: raw.deadline,
      categoryId: raw.categoryId,
      date: raw.date,
      isPlanned: raw.isPlanned,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
      contributions,
      totalAmount: Math.round((ownAmount + contributionsTotal) * 100) / 100,
    });
  },
};

/** A contribution read through its goal's `contributions`, so its parent is that goal. */
function toContributionProps(raw: PrismaFund, parentId: string): FundContributionProps {
  return {
    id: raw.id,
    userId: raw.userId,
    parentId,
    name: raw.name,
    description: raw.description,
    amount: Number(raw.amount),
    categoryId: raw.categoryId,
    date: raw.date,
    isPlanned: raw.isPlanned,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}
