import type { InvestmentEntity } from "../entities/investment.entity";
import type { WriteOptions } from "../../../../shared/domain/write-options";

export type { WriteOptions };

/** How a new investment or movement is written. */
export interface CreateOptions extends WriteOptions {
  /** False when the money never passed through the account: no linked transaction is written. */
  recordTransaction?: boolean;
}
import type { InvestmentType, MovementType, Liquidity, BenchmarkType } from "@arcula/shared-types";

export interface IInvestmentRepository {
  findAllByUserId(userId: string): Promise<InvestmentEntity[]>;
  findByIdAndUserId(id: string, userId: string): Promise<InvestmentEntity | null>;
  create(
    data: {
      userId: string;
      name: string;
      type: InvestmentType;
      amount: number;
      date: Date;
      isPlanned: boolean;
      notes: string | null;
      currentValue: number | null;
      valueUpdatedAt: Date | null;
      targetValue: number | null;
      institution: string | null;
      maturityDate: Date | null;
      liquidity: Liquidity | null;
      quantity: number | null;
      unitPrice: number | null;
      benchmarkType: BenchmarkType | null;
      benchmarkValue: number | null;
    },
    options?: CreateOptions,
  ): Promise<InvestmentEntity>;
  createMovement(
    data: {
      userId: string;
      investmentId: string;
      type: MovementType;
      amount: number;
      date: Date;
      isPlanned: boolean;
      notes: string | null;
    },
    options?: CreateOptions,
  ): Promise<InvestmentEntity>;
  updateMovement(
    movementId: string,
    userId: string,
    data: Partial<{
      type: MovementType;
      amount: number;
      date: Date;
      isPlanned: boolean;
      notes: string | null;
    }>,
    options?: WriteOptions,
  ): Promise<InvestmentEntity | null>;
  deleteMovement(movementId: string, userId: string): Promise<boolean>;
  findMovementById(
    movementId: string,
    userId: string,
  ): Promise<{ id: string; investmentId: string } | null>;
  update(
    id: string,
    userId: string,
    data: Partial<{
      name: string;
      type: InvestmentType;
      amount: number;
      date: Date;
      isPlanned: boolean;
      notes: string | null;
      currentValue: number | null;
      valueUpdatedAt: Date | null;
      targetValue: number | null;
      institution: string | null;
      maturityDate: Date | null;
      liquidity: Liquidity | null;
      quantity: number | null;
      unitPrice: number | null;
      benchmarkType: BenchmarkType | null;
      benchmarkValue: number | null;
    }>,
  ): Promise<InvestmentEntity | null>;
  delete(id: string, userId: string): Promise<boolean>;
}

export const INVESTMENT_REPOSITORY = Symbol("IInvestmentRepository");
