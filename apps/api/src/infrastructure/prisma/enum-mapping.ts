import type * as Db from "@arcula/database";
import {
  BenchmarkType,
  CategoryType,
  InvestmentType,
  Liquidity,
  MovementType,
  SignupMode,
  TransactionStatus,
  TransactionType,
  UserRole,
} from "@arcula/shared-types";

/*
 * Prisma generates each enum as a string union; shared-types declares a TS enum
 * with the same values. These maps turn one into the other without a cast. Each
 * is keyed by the Prisma union, so a value added to the schema but not to
 * shared-types fails tsc here instead of passing through unchecked.
 */

export const TRANSACTION_TYPE_FROM_DB: Record<Db.TransactionType, TransactionType> = {
  EXPENSE: TransactionType.EXPENSE,
  RECEIVABLE: TransactionType.RECEIVABLE,
};

export const TRANSACTION_STATUS_FROM_DB: Record<Db.TransactionStatus, TransactionStatus> = {
  PLANNED: TransactionStatus.PLANNED,
  PAID: TransactionStatus.PAID,
  RECEIVED: TransactionStatus.RECEIVED,
  OVERDUE: TransactionStatus.OVERDUE,
};

export const CATEGORY_TYPE_FROM_DB: Record<Db.CategoryType, CategoryType> = {
  EXPENSE: CategoryType.EXPENSE,
  RECEIVABLE: CategoryType.RECEIVABLE,
};

export const INVESTMENT_TYPE_FROM_DB: Record<Db.InvestmentType, InvestmentType> = {
  TREASURY: InvestmentType.TREASURY,
  FIXED_INCOME: InvestmentType.FIXED_INCOME,
  STOCKS: InvestmentType.STOCKS,
  FUNDS: InvestmentType.FUNDS,
  OTHER: InvestmentType.OTHER,
  FII: InvestmentType.FII,
  ETF: InvestmentType.ETF,
  CRYPTO: InvestmentType.CRYPTO,
  POUPANCA: InvestmentType.POUPANCA,
  PREVIDENCIA: InvestmentType.PREVIDENCIA,
  COE: InvestmentType.COE,
};

export const MOVEMENT_TYPE_FROM_DB: Record<Db.MovementType, MovementType> = {
  APORTE: MovementType.APORTE,
  RESGATE: MovementType.RESGATE,
  PROVENTO: MovementType.PROVENTO,
  MARCACAO: MovementType.MARCACAO,
};

export const LIQUIDITY_FROM_DB: Record<Db.Liquidity, Liquidity> = {
  DAILY: Liquidity.DAILY,
  AT_MATURITY: Liquidity.AT_MATURITY,
};

export const BENCHMARK_TYPE_FROM_DB: Record<Db.BenchmarkType, BenchmarkType> = {
  CDI: BenchmarkType.CDI,
  IPCA: BenchmarkType.IPCA,
  PREFIXED: BenchmarkType.PREFIXED,
  IBOV: BenchmarkType.IBOV,
};

export const USER_ROLE_FROM_DB: Record<Db.UserRole, UserRole> = {
  ADMIN: UserRole.ADMIN,
  MEMBER: UserRole.MEMBER,
};

export const SIGNUP_MODE_FROM_DB: Record<Db.SignupMode, SignupMode> = {
  INVITE_ONLY: SignupMode.INVITE_ONLY,
  OPEN: SignupMode.OPEN,
};
