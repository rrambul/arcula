export enum TransactionType {
  EXPENSE = "EXPENSE",
  RECEIVABLE = "RECEIVABLE",
}

export enum TransactionStatus {
  PLANNED = "PLANNED",
  PAID = "PAID",
  RECEIVED = "RECEIVED",
  OVERDUE = "OVERDUE",
}

export enum CategoryType {
  EXPENSE = "EXPENSE",
  RECEIVABLE = "RECEIVABLE",
}

export enum RecurrenceFrequency {
  MONTHLY = "MONTHLY",
  YEARLY = "YEARLY",
}

export enum BudgetGroupSource {
  CATEGORIES = "CATEGORIES",
  INVESTMENTS = "INVESTMENTS",
  FUND_DEPOSITS = "FUND_DEPOSITS",
}

export enum InvestmentType {
  TREASURY = "TREASURY",
  FIXED_INCOME = "FIXED_INCOME",
  STOCKS = "STOCKS",
  FUNDS = "FUNDS",
  OTHER = "OTHER",
  FII = "FII",
  ETF = "ETF",
  CRYPTO = "CRYPTO",
  POUPANCA = "POUPANCA",
  PREVIDENCIA = "PREVIDENCIA",
  COE = "COE",
}

export enum MovementType {
  APORTE = "APORTE",
  RESGATE = "RESGATE",
  PROVENTO = "PROVENTO",
  MARCACAO = "MARCACAO",
}

export enum Liquidity {
  DAILY = "DAILY",
  AT_MATURITY = "AT_MATURITY",
}

export enum UserRole {
  ADMIN = "ADMIN",
  MEMBER = "MEMBER",
}

export enum SignupMode {
  INVITE_ONLY = "INVITE_ONLY",
  OPEN = "OPEN",
}

export enum BenchmarkType {
  CDI = "CDI",
  IPCA = "IPCA",
  PREFIXED = "PREFIXED",
  IBOV = "IBOV",
}

/**
 * Every field key a proposed action's preview may use. The API renders previews
 * with these keys and the clients translate them, so a key added on one side
 * without the other would show a raw identifier next to money the user is about
 * to approve. Both sides assert against this list.
 */
export const PROPOSED_ACTION_FIELD_KEYS = [
  "title",
  "amount",
  "type",
  "category",
  "date",
  "status",
  "description",
  "name",
  "color",
  "price",
  "plannedDate",
  "term",
  "tier",
  "initialAmount",
  "targetAmount",
  "deadline",
  "transaction",
  "newTitle",
  "newAmount",
  "newDate",
  "newStatus",
  "newCategory",
] as const;

export type ProposedActionFieldKey = (typeof PROPOSED_ACTION_FIELD_KEYS)[number];

/**
 * How the user plans to pay for a wishlist item, in display order. Stored in a
 * VARCHAR column like the item's term and tier, not a Postgres enum; the Zod
 * schemas and both apps' pickers read the allowed values from this list.
 */
export const WISHLIST_PAYMENT_METHODS = [
  "PIX",
  "CREDIT_CARD",
  "DEBIT_CARD",
  "BOLETO",
  "CASH",
] as const;

export type WishlistPaymentMethod = (typeof WISHLIST_PAYMENT_METHODS)[number];
