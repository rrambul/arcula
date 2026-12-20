import type {
  Investment as PrismaInvestment,
  InvestmentMovement as PrismaInvestmentMovement,
} from "@arcula/database";
import { InvestmentEntity } from "../../domain/entities/investment.entity";
import type { InvestmentMovementProps } from "../../domain/entities/investment.entity";
import {
  BENCHMARK_TYPE_FROM_DB,
  INVESTMENT_TYPE_FROM_DB,
  LIQUIDITY_FROM_DB,
  MOVEMENT_TYPE_FROM_DB,
} from "../../../../infrastructure/prisma/enum-mapping";
import { calculateXirr } from "@arcula/shared-utils";
import { costBasis, markedReturn, positionCashflows } from "../../application/position-valuation";

type PrismaInvestmentWithMovements = PrismaInvestment & {
  movements?: PrismaInvestmentMovement[];
};

export const InvestmentMapper = {
  /**
   * `now` is the date a marked position is valued at for its XIRR; it
   * defaults to the current time and is a parameter so specs stay
   * deterministic. Pass it explicitly: `records.map(InvestmentMapper.toDomain)`
   * would hand the array index in as the date.
   */
  toDomain: (raw: PrismaInvestmentWithMovements, now: Date = new Date()): InvestmentEntity => {
    const movements = raw.movements?.map((m) => InvestmentMapper.movementToProps(m));

    const ownAmount = Number(raw.amount);
    // Cost basis nets withdrawals: initial + aportes − resgates.
    // Proventos and marcações don't change the amount invested.
    const totalAmount = costBasis(ownAmount, movements);

    // Mark-to-market (Phase 1.1): compare the manually-entered current value
    // against the cost basis to surface realized return. Null until marked.
    const currentValue = raw.currentValue == null ? null : Number(raw.currentValue);
    const marked = currentValue === null ? null : markedReturn(totalAmount, currentValue);

    // XIRR (money-weighted annualized return) — needs a current value to mark
    // the position to today; null otherwise.
    const xirr =
      currentValue === null
        ? null
        : calculateXirr(
            positionCashflows({ amount: ownAmount, date: raw.date, currentValue, movements }, now),
          );

    return new InvestmentEntity({
      id: raw.id,
      userId: raw.userId,
      parentId: raw.parentId,
      name: raw.name,
      type: INVESTMENT_TYPE_FROM_DB[raw.type],
      amount: ownAmount,
      date: raw.date,
      isPlanned: raw.isPlanned,
      notes: raw.notes,
      currentValue,
      valueUpdatedAt: raw.valueUpdatedAt ?? null,
      targetValue: raw.targetValue == null ? null : Number(raw.targetValue),
      institution: raw.institution,
      maturityDate: raw.maturityDate ?? null,
      liquidity: raw.liquidity === null ? null : LIQUIDITY_FROM_DB[raw.liquidity],
      quantity: raw.quantity == null ? null : Number(raw.quantity),
      unitPrice: raw.unitPrice == null ? null : Number(raw.unitPrice),
      benchmarkType: raw.benchmarkType === null ? null : BENCHMARK_TYPE_FROM_DB[raw.benchmarkType],
      benchmarkValue: raw.benchmarkValue == null ? null : Number(raw.benchmarkValue),
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
      movements,
      totalAmount,
      returnAmount: marked?.returnAmount,
      returnPercent: marked?.returnPercent,
      xirr,
    });
  },

  movementToProps: (raw: PrismaInvestmentMovement): InvestmentMovementProps => {
    return {
      id: raw.id,
      userId: raw.userId,
      investmentId: raw.investmentId,
      type: MOVEMENT_TYPE_FROM_DB[raw.type],
      amount: Number(raw.amount),
      date: raw.date,
      isPlanned: raw.isPlanned,
      notes: raw.notes,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    };
  },
};
