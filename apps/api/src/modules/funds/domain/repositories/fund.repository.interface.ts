import type { FundEntity } from "../entities/fund.entity";
import type { WriteOptions } from "../../../../shared/domain/write-options";

export type { WriteOptions };

/** The fields an edit of a goal or a contribution can write. */
export type FundPatch = Partial<{
  name: string;
  description: string | null;
  amount: number;
  targetAmount: number | null;
  deadline: Date | null;
  categoryId: string | null;
  date: Date;
  isPlanned: boolean;
}>;

export interface IFundRepository {
  findAllByUserId(userId: string): Promise<FundEntity[]>;
  findByIdAndUserId(id: string, userId: string): Promise<FundEntity | null>;
  create(
    data: {
      userId: string;
      name: string;
      description: string | null;
      amount: number;
      targetAmount: number | null;
      deadline: Date | null;
      categoryId: string | null;
      date: Date;
      isPlanned: boolean;
    },
    options?: WriteOptions,
  ): Promise<FundEntity>;
  createContribution(
    data: {
      userId: string;
      parentId: string;
      amount: number;
      date: Date;
      isPlanned: boolean;
    },
    options?: WriteOptions,
  ): Promise<FundEntity | null>;
  update(id: string, userId: string, data: FundPatch): Promise<FundEntity | null>;
  delete(id: string, userId: string): Promise<boolean>;
  /**
   * Money spent from each of the given goals (transactions with that fundId),
   * all time. A goal nothing was spent from has no entry.
   */
  sumSpentByFund(userId: string, fundIds: string[]): Promise<Map<string, number>>;
}

export const FUND_REPOSITORY = Symbol("IFundRepository");
