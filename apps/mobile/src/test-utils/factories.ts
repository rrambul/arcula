import {
  BudgetGroupSource,
  CategoryType,
  FeedbackType,
  InvestmentType,
  MovementType,
  TransactionStatus,
  TransactionType,
} from "@arcula/shared-types";
import type {
  AnomaliesResult,
  BudgetGroup,
  BudgetGroupSummary,
  BudgetRecommendations,
  CashflowForecast,
  Category,
  CreditCard,
  Feedback,
  Fund,
  FundContribution,
  HealthScore,
  Investment,
  InvestmentMovement,
  MonthlySummary,
  Profile,
  PurchaseWishlistItem,
  SpendingInsights,
  Transaction,
} from "@arcula/shared-types";
import type { ProposedAction } from "@arcula/shared-types";
import type { InstallmentPurchaseWithDetails, InvestmentSummary } from "../api/use-finances";

let seq = 0;
const id = (prefix: string) => `${prefix}-${++seq}`;

export function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: id("profile"),
    displayName: "Test User",
    currency: "BRL",
    onboardedAt: new Date("2026-01-01"),
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

export function makeCategory(overrides: Partial<Category> = {}): Category {
  return {
    id: id("category"),
    userId: "user-1",
    budgetGroupId: null,
    name: "Groceries",
    type: CategoryType.EXPENSE,
    icon: null,
    color: "#10b981",
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

export function makeTransaction(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: id("transaction"),
    userId: "user-1",
    categoryId: "category-1",
    creditCardId: null,
    installmentPurchaseId: null,
    installmentNumber: null,
    recurringGroupId: null,
    recurrenceFrequency: null,
    tags: [],
    fundId: null,
    investmentId: null,
    investmentMovementId: null,
    fundContributionId: null,
    creditCardName: null,
    installmentIsPlanned: false,
    title: "Coffee",
    description: null,
    amount: 12.5,
    date: new Date("2026-06-10"),
    type: TransactionType.EXPENSE,
    status: TransactionStatus.PAID,
    createdAt: new Date("2026-06-10"),
    updatedAt: new Date("2026-06-10"),
    ...overrides,
  };
}

export function makeFundContribution(overrides: Partial<FundContribution> = {}): FundContribution {
  return {
    id: id("contribution"),
    userId: "user-1",
    parentId: "fund-1",
    name: "Deposit",
    description: null,
    amount: 100,
    categoryId: null,
    date: new Date("2026-02-01"),
    isPlanned: false,
    createdAt: new Date("2026-02-01"),
    updatedAt: new Date("2026-02-01"),
    ...overrides,
  };
}

export function makeFund(overrides: Partial<Fund> = {}): Fund {
  return {
    id: id("fund"),
    userId: "user-1",
    parentId: null,
    name: "Emergency",
    description: null,
    amount: 0,
    targetAmount: null,
    deadline: null,
    categoryId: null,
    date: new Date("2026-01-01"),
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    contributions: [],
    ...overrides,
  };
}

export function makeCreditCard(overrides: Partial<CreditCard> = {}): CreditCard {
  return {
    id: id("card"),
    userId: "user-1",
    name: "Nubank",
    brand: "Mastercard",
    creditLimit: 5000,
    closingDay: 10,
    dueDay: 17,
    color: "#8b5cf6",
    icon: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

export function makeInvestment(overrides: Partial<Investment> = {}): Investment {
  return {
    id: id("investment"),
    userId: "user-1",
    parentId: null,
    name: "Tesouro Selic",
    type: InvestmentType.TREASURY,
    amount: 1000,
    date: new Date("2026-01-01"),
    isPlanned: false,
    notes: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

export function makeInvestmentMovement(
  overrides: Partial<InvestmentMovement> = {},
): InvestmentMovement {
  return {
    id: id("movement"),
    userId: "user-1",
    investmentId: "investment-1",
    type: MovementType.APORTE,
    amount: 500,
    date: new Date("2026-02-01"),
    isPlanned: false,
    notes: null,
    createdAt: new Date("2026-02-01"),
    updatedAt: new Date("2026-02-01"),
    ...overrides,
  };
}

export function makeInvestmentSummary(
  overrides: Partial<InvestmentSummary> = {},
): InvestmentSummary {
  return {
    month: "2026-06",
    totalActive: 10000,
    totalPlanned: 2000,
    projectedTotal: 11200,
    activeCount: 3,
    activeCdiYield: {
      annualRate: 0.1065,
      invested: 10000,
      projectedTotal12m: 11065,
      projectedYield12m: 1065,
    },
    ...overrides,
  };
}

export function makeBudgetGroupSummary(
  overrides: Partial<BudgetGroupSummary> = {},
): BudgetGroupSummary {
  return {
    budgetGroupId: id("budget-group"),
    name: "Essentials",
    icon: null,
    color: "#10b981",
    monthlyTarget: 1000,
    actual: 600,
    sourceType: BudgetGroupSource.CATEGORIES,
    ...overrides,
  };
}

export function makeBudgetGroup(overrides: Partial<BudgetGroup> = {}): BudgetGroup {
  return {
    id: id("budget-group"),
    userId: "user-1",
    name: "Essentials",
    icon: null,
    color: "#10b981",
    monthlyTarget: 1000,
    incomePct: null,
    stretchTarget: null,
    sourceType: BudgetGroupSource.CATEGORIES,
    position: 0,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    categoryIds: [],
    ...overrides,
  };
}

export function makeInstallmentPurchase(
  overrides: Partial<InstallmentPurchaseWithDetails> = {},
): InstallmentPurchaseWithDetails {
  return {
    id: id("installment"),
    userId: "user-1",
    creditCardId: null,
    fundId: null,
    title: "iPhone",
    description: null,
    totalAmount: 6000,
    numInstallments: 12,
    firstInstallmentDate: new Date("2026-01-15"),
    isPlanned: false,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    transactions: [],
    paidCount: 0,
    ...overrides,
  };
}

export function makeWishlistItem(
  overrides: Partial<PurchaseWishlistItem> = {},
): PurchaseWishlistItem {
  return {
    id: id("wishlist"),
    userId: "user-1",
    title: "New laptop",
    description: null,
    price: 4500,
    plannedDate: new Date("2026-12-01"),
    category: "LONG_TERM",
    tier: "ESSENTIAL",
    paymentMethod: null,
    installments: 1,
    purchased: false,
    purchasedAt: null,
    position: 0,
    fundId: null,
    transactionId: null,
    purchaseListId: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

export function makeFeedback(overrides: Partial<Feedback> = {}): Feedback {
  return {
    id: id("feedback"),
    userId: "user-1",
    type: FeedbackType.FEEDBACK,
    message: "Great app!",
    pageUrl: null,
    appVersion: "1.0.0",
    userAgent: null,
    createdAt: new Date("2026-01-01"),
    ...overrides,
  };
}

export function makeSpendingInsights(overrides: Partial<SpendingInsights> = {}): SpendingInsights {
  return {
    month: "2026-06",
    insights: ["You spent 20% less on dining out this month.", "Groceries are your top category."],
    generatedAt: "2026-06-15T12:00:00.000Z",
    ...overrides,
  };
}

export function makeHealthScore(overrides: Partial<HealthScore> = {}): HealthScore {
  return {
    month: "2026-06",
    score: 78,
    rating: "good",
    components: [
      { key: "savings", score: 80 },
      { key: "budget", score: 75 },
    ],
    summary: "Your finances are in good shape this month.",
    generatedAt: "2026-06-15T12:00:00.000Z",
    ...overrides,
  };
}

export function makeAnomaliesResult(overrides: Partial<AnomaliesResult> = {}): AnomaliesResult {
  return {
    month: "2026-06",
    anomalies: [
      {
        transactionId: "transaction-1",
        type: "high_amount",
        severity: "warning",
        title: "Unusually high expense",
        amount: 1200,
        message: "This expense is much larger than your usual spending.",
      },
    ],
    generatedAt: "2026-06-15T12:00:00.000Z",
    ...overrides,
  };
}

export function makeCashflowForecast(overrides: Partial<CashflowForecast> = {}): CashflowForecast {
  return {
    month: "2026-06",
    currentPosition: 1000,
    expectedInflows: 5000,
    expectedOutflows: 3200,
    projectedEndBalance: 2800,
    summary: "You're on track to grow your balance over the next two months.",
    generatedAt: "2026-06-15T12:00:00.000Z",
    ...overrides,
  };
}

export function makeBudgetRecommendations(
  overrides: Partial<BudgetRecommendations> = {},
): BudgetRecommendations {
  return {
    month: "2026-06",
    recommendations: [
      {
        budgetGroupId: "budget-group-1",
        name: "Dining",
        currentTarget: 800,
        recommendedTarget: 600,
        rationale: "You've consistently spent under this budget.",
      },
    ],
    generatedAt: "2026-06-15T12:00:00.000Z",
    ...overrides,
  };
}

export function makeMonthlySummary(overrides: Partial<MonthlySummary> = {}): MonthlySummary {
  return {
    month: "2026-06",
    totalIncome: 5000,
    totalExpenses: 3200,
    totalInvestments: 800,
    balance: 1000,
    plannedVsRealized: {
      plannedExpenses: 3500,
      realizedExpenses: 3200,
      plannedIncome: 5000,
      realizedIncome: 5000,
      overdueExpenses: 0,
      overdueIncome: 0,
    },
    expensesByCategory: [],
    receivablesByCategory: [],
    budgetGroupSummary: [],
    ...overrides,
  };
}

export function makeProposedAction(overrides: Partial<ProposedAction> = {}): ProposedAction {
  return {
    id: "action-1",
    kind: "create_transaction",
    summary: "Record expense R$ 12,50 — Coffee",
    fields: [
      { key: "title", value: "Coffee" },
      { key: "amount", value: "R$ 12,50" },
    ],
    status: "PENDING",
    destructive: false,
    writeCount: 1,
    affectedCount: null,
    error: null,
    expiresAt: "2026-07-31T13:00:00.000Z",
    createdAt: "2026-07-31T12:00:00.000Z",
    ...overrides,
  };
}
