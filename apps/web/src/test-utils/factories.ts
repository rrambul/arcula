import {
  CategoryType,
  TransactionType,
  TransactionStatus,
  InvestmentType,
  MovementType,
  BudgetGroupSource,
} from "@arcula/shared-types";
import type {
  Category,
  Transaction,
  CreditCard,
  BudgetGroup,
  MonthlyAllowance,
  PurchaseList,
  PurchaseListItem,
} from "@arcula/shared-types";

let counter = 0;
function uid() {
  return `test-${++counter}`;
}

export function makeCategory(overrides: Partial<Category> = {}): Category {
  return {
    id: uid(),
    userId: "user-1",
    budgetGroupId: null,
    name: "Food",
    type: CategoryType.EXPENSE,
    icon: null,
    color: "#FF6B6B",
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

export function makeTransaction(
  overrides: Partial<Omit<Transaction, "date">> & { date?: string | Date } = {},
): Transaction {
  return {
    id: uid(),
    userId: "user-1",
    title: "Groceries",
    type: TransactionType.EXPENSE,
    status: TransactionStatus.PAID,
    amount: 150,
    date: "2026-06-01",
    categoryId: "cat-1",
    creditCardId: null,
    creditCardName: null,
    installmentIsPlanned: false,
    description: null,
    recurringGroupId: null,
    recurrenceFrequency: null,
    tags: [],
    fundId: null,
    investmentId: null,
    investmentMovementId: null,
    fundContributionId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as Transaction;
}

export function makeCreditCard(overrides: Partial<CreditCard> = {}): CreditCard {
  return {
    id: uid(),
    userId: "user-1",
    name: "Nubank",
    brand: "Mastercard",
    creditLimit: 5000,
    closingDay: 5,
    dueDay: 15,
    color: "#820AD1",
    icon: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

export function makeFund(overrides: Record<string, unknown> = {}) {
  return {
    id: uid(),
    userId: "user-1",
    name: "Emergency",
    description: null,
    amount: 5000,
    targetAmount: null,
    deadline: null,
    totalAmount: 5000,
    spent: 0,
    date: "2026-01-01",
    categoryId: null,
    parentId: null,
    contributions: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

export function makeInvestment(overrides: Record<string, unknown> = {}) {
  return {
    id: uid(),
    userId: "user-1",
    name: "Tesouro Selic 2029",
    type: InvestmentType.TREASURY,
    amount: 10000,
    totalAmount: 10000,
    date: "2026-01-15",
    isPlanned: false,
    notes: null,
    currentValue: null,
    valueUpdatedAt: null,
    movements: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

export function makeInvestmentMovement(overrides: Record<string, unknown> = {}) {
  return {
    id: uid(),
    userId: "user-1",
    investmentId: "inv-1",
    type: MovementType.APORTE,
    amount: 2000,
    date: "2026-03-01",
    isPlanned: false,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

export function makeInstallmentPurchase(overrides: Record<string, unknown> = {}) {
  return {
    id: uid(),
    userId: "user-1",
    title: "Laptop",
    description: null,
    totalAmount: 6000,
    numInstallments: 12,
    firstInstallmentDate: "2026-01-15",
    isPlanned: false,
    categoryId: "cat-1",
    creditCardId: null,
    fundId: null,
    paidCount: 0,
    transactions: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

export function makeWishlistItem(overrides: Record<string, unknown> = {}) {
  return {
    id: uid(),
    userId: "user-1",
    title: "New Phone",
    description: null,
    price: 5000,
    plannedDate: "2026-08-01",
    category: "SHORT_TERM",
    tier: "ESSENTIAL",
    paymentMethod: null,
    installments: 1,
    position: 0,
    purchased: false,
    purchasedAt: null,
    fundId: null,
    transactionId: null,
    purchaseListId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

export function makePurchaseListItem(overrides: Partial<PurchaseListItem> = {}): PurchaseListItem {
  return {
    id: uid(),
    userId: "user-1",
    listId: "list-1",
    name: "Balloons",
    unitPrice: 10,
    quantity: 1,
    bought: false,
    store: null,
    link: null,
    notes: null,
    position: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

/**
 * A purchase list. `total`/`boughtTotal` are derived from `items` unless the
 * override sets them, so a test that only passes items gets honest sums.
 */
export function makePurchaseList(overrides: Partial<PurchaseList> = {}): PurchaseList {
  const items = overrides.items ?? [];
  let total = 0;
  let boughtTotal = 0;
  for (const item of items) {
    total += item.unitPrice * item.quantity;
    if (item.bought) boughtTotal += item.unitPrice * item.quantity;
  }
  return {
    id: uid(),
    userId: "user-1",
    name: "Birthday party",
    notes: null,
    items,
    total: Math.round(total * 100) / 100,
    boughtTotal: Math.round(boughtTotal * 100) / 100,
    wishlistItemId: null,
    plannedDate: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

export function makeCdiYield(overrides: Record<string, unknown> = {}) {
  return {
    annualRate: 0.1365,
    invested: 10000,
    effectiveRate12m: 0.1365,
    rateDate: "2026-06-01",
    isLive: true,
    projectedYield12m: 1365,
    projectedTotal12m: 11365,
    ...overrides,
  };
}

export function makeBudgetGroupMonthlyTarget(overrides: Record<string, unknown> = {}) {
  return {
    budgetGroupId: "bg-1",
    month: "2026-07",
    amount: 1200,
    ...overrides,
  };
}

export function makeMonthTrendItem(overrides: Record<string, unknown> = {}) {
  return {
    month: "2026-01",
    totalIncome: 5000,
    totalExpenses: 3000,
    totalInvestments: 1000,
    plannedInvestments: 500,
    balance: 1000,
    plannedExpenses: 2000,
    realizedExpenses: 1000,
    plannedIncome: 3000,
    realizedIncome: 2000,
    movedToSavings: 0,
    ...overrides,
  };
}

export function makeBudgetGroup(overrides: Partial<BudgetGroup> = {}): BudgetGroup {
  return {
    id: uid(),
    userId: "user-1",
    name: "Fixed Costs",
    icon: null,
    color: "#6366f1",
    monthlyTarget: 1000,
    incomePct: null,
    stretchTarget: null,
    sourceType: BudgetGroupSource.CATEGORIES,
    position: 0,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

export function makeAllowance(overrides: Partial<MonthlyAllowance> = {}): MonthlyAllowance {
  return {
    month: "2026-09",
    safetyMarginPct: 0,
    expectedIncome: 25400,
    installmentCommitted: 1700,
    recurringCommitted: 4400,
    fixedCommitted: 6100,
    investmentFloor: 8000,
    invested: 0,
    investmentReserved: 8000,
    goalTarget: 0,
    goalDeposited: 0,
    goalReserved: 0,
    safetyMargin: 0,
    allowance: 11300,
    variableSpent: 4310,
    variableOnCard: 3900,
    variableOnCardUnpaid: 2900,
    stillAvailable: 6990,
    spentPct: 38.1,
    daysRemaining: 12,
    dailyPace: 582.5,
    reservedForFuture: 8000,
    goalsRequiredMonthly: 0,
    goalsCoverage: 8000,
    goals: [],
    investmentIncomePct: null,
    stretchTarget: 0,
    stretchInvested: 0,
    stretchAffordable: 0,
    ...overrides,
  };
}
