import type {
  TransactionType,
  TransactionStatus,
  CategoryType,
  RecurrenceFrequency,
  BudgetGroupSource,
  InvestmentType,
  MovementType,
  Liquidity,
  BenchmarkType,
  WishlistPaymentMethod,
} from "./enums";

export interface Profile {
  id: string;
  displayName: string;
  currency: string;
  onboardedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Category {
  id: string;
  userId: string;
  budgetGroupId: string | null;
  name: string;
  type: CategoryType;
  icon: string | null;
  color: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** How many transactions are filed under a category (`GET /api/categories/usage`). */
export interface CategoryUsage {
  categoryId: string;
  transactionCount: number;
}

export interface BudgetGroup {
  id: string;
  userId: string;
  name: string;
  icon: string | null;
  color: string | null;
  monthlyTarget: number;
  /**
   * INVESTMENTS only. When set, the month's target is this share of the month's
   * expected income (a per-month override still wins); `monthlyTarget` is the
   * fallback for a month with no income on file.
   */
  incomePct: number | null;
  /** INVESTMENTS only. "Meta estendida": extra aporte wanted when the month has slack. Never claimed off the top. */
  stretchTarget: number | null;
  sourceType: BudgetGroupSource;
  position: number;
  createdAt: Date;
  updatedAt: Date;
  /** Assigned expense category IDs (when sourceType is CATEGORIES). */
  categoryIds?: string[];
  /** Assigned investment (position) IDs (when sourceType is INVESTMENTS). */
  investmentIds?: string[];
  /** Assigned goal (fund) IDs (when sourceType is FUND_DEPOSITS). */
  fundIds?: string[];
}

export interface BudgetGroupSummary {
  budgetGroupId: string;
  name: string;
  icon: string | null;
  color: string | null;
  monthlyTarget: number;
  actual: number;
  /** Drives fill semantics: INVESTMENTS/FUND_DEPOSITS budgets are "good when full". */
  sourceType: BudgetGroupSource;
}

/** A per-month override of a budget group's target (month is YYYY-MM). */
export interface BudgetGroupMonthlyTarget {
  budgetGroupId: string;
  month: string;
  amount: number;
}

export interface SpendingInsights {
  month: string;
  insights: string[];
  generatedAt: string;
}

/** An actionable recommendation in the AI financial review. */
export interface FinancialReviewRecommendation {
  title: string;
  detail: string;
  /** Rough monthly saving unlocked by acting on it, when quantifiable. */
  estimatedMonthlySaving?: number | null;
}

/** A pattern worth breaking, surfaced by the AI financial review. */
export interface FinancialReviewWatchout {
  title: string;
  detail: string;
}

/**
 * Multi-month AI financial review: what happened, where it's heading, what to
 * optimize, and what to avoid — grounded in the last months of data.
 */
export interface FinancialReview {
  month: string;
  /** Months covered (oldest first), e.g. ["2026-01", ..., "2026-06"]. */
  monthsAnalyzed: string[];
  analysis: string[];
  predictions: string[];
  optimizations: FinancialReviewRecommendation[];
  watchouts: FinancialReviewWatchout[];
  generatedAt: string;
}

export interface CategorySuggestion {
  categoryId: string | null;
  categoryName: string | null;
  confidence: number;
}

export interface HealthScoreComponent {
  key: string;
  score: number;
}

export interface HealthScore {
  month: string;
  score: number;
  rating: "excellent" | "good" | "fair" | "attention";
  components: HealthScoreComponent[];
  summary: string;
  generatedAt: string;
}

export interface BudgetRecommendation {
  budgetGroupId: string;
  name: string;
  currentTarget: number;
  recommendedTarget: number;
  rationale: string;
}

export interface BudgetRecommendations {
  month: string;
  recommendations: BudgetRecommendation[];
  generatedAt: string;
}

export interface Anomaly {
  transactionId: string;
  type: "duplicate" | "high_amount";
  severity: "info" | "warning";
  title: string;
  amount: number;
  message: string;
}

export interface AnomaliesResult {
  month: string;
  anomalies: Anomaly[];
  generatedAt: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatResponse {
  answer: string;
  /** Thread the exchange was stored in — new threads are created server-side. */
  threadId: string;
  /** Auto-generated title, so a new thread can be shown in the history immediately. */
  threadTitle: string;
  /** Writes the assistant wants to make. None has happened; each needs approval. */
  pendingActions: ProposedAction[];
}

/** A saved conversation, as listed in the chat history. */
export interface ChatThread {
  id: string;
  title: string;
  messageCount: number;
  /** Preview of the last message in the thread, for the history list. */
  lastMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChatThreadDetail extends ChatThread {
  messages: ChatMessage[];
  /** Still-pending proposals, so reopening a conversation does not strand them. */
  pendingActions: ProposedAction[];
}

/** A durable fact the assistant remembers about the user between conversations. */
export interface AssistantMemory {
  id: string;
  kind: "GOAL" | "PREFERENCE" | "FACT" | "CONSTRAINT";
  content: string;
  /** Null when the user wrote the memory by hand. */
  sourceThreadId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ProposedActionStatus =
  "PENDING" | "EXECUTING" | "CONFIRMED" | "REJECTED" | "EXPIRED" | "FAILED";

/** One line of the "exactly what will happen" preview shown before approving. */
export interface ProposedActionField {
  /** Stable key the UI maps to a translated label, e.g. "amount". */
  key: string;
  /** Display-ready value, rendered verbatim. */
  value: string;
}

/**
 * A database write the assistant wants to make. Nothing is executed until the
 * user confirms it by id — the payload never round-trips through the client.
 */
export interface ProposedAction {
  id: string;
  /** Registry key, e.g. "create_transaction". */
  kind: string;
  summary: string;
  fields: ProposedActionField[];
  status: ProposedActionStatus;
  /** True for actions that remove data, so the UI can warn harder. */
  destructive: boolean;
  /** Rows the action will write; >1 for a recurring series. */
  writeCount: number;
  /** Populated once executed. */
  affectedCount: number | null;
  error: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface CashflowForecast {
  month: string;
  currentPosition: number;
  expectedInflows: number;
  expectedOutflows: number;
  projectedEndBalance: number;
  summary: string;
  generatedAt: string;
}

export interface IncomeCommitmentMonth {
  month: string;
  expectedIncome: number;
  installmentCommitted: number;
  recurringCommitted: number;
  committed: number;
  free: number;
  /** committed / expectedIncome as a percentage (1 decimal), or null when no income is expected. */
  committedPct: number | null;
}

export interface IncomeCommitmentInstallment {
  installmentPurchaseId: string;
  title: string;
  remainingInstallments: number;
  totalInHorizon: number;
}

export interface IncomeCommitment {
  fromMonth: string;
  months: IncomeCommitmentMonth[];
  totalExpectedIncome: number;
  totalCommitted: number;
  totalInstallmentCommitted: number;
  totalRecurringCommitted: number;
  /** What the months with expected income have committed; months without income stay out. */
  committedWithIncome: number;
  /** committedWithIncome / totalExpectedIncome as a percentage, or null when no month has income. */
  averageCommittedPct: number | null;
  /** The months (`YYYY-MM`) with no expected income: unknown, not 100% committed. */
  monthsWithoutIncome: string[];
  installments: IncomeCommitmentInstallment[];
}

export interface AllowanceGoal {
  fundId: string;
  name: string;
  target: number;
  current: number;
  deadline: string;
  monthsRemaining: number;
  requiredMonthly: number;
}

export interface MonthlyAllowance {
  month: string;
  safetyMarginPct: number;
  expectedIncome: number;
  installmentCommitted: number;
  recurringCommitted: number;
  fixedCommitted: number;
  investmentFloor: number;
  invested: number;
  investmentReserved: number;
  goalTarget: number;
  goalDeposited: number;
  goalReserved: number;
  safetyMargin: number;
  allowance: number;
  variableSpent: number;
  variableOnCard: number;
  variableOnCardUnpaid: number;
  stillAvailable: number;
  spentPct: number | null;
  daysRemaining: number;
  dailyPace: number | null;
  reservedForFuture: number;
  goalsRequiredMonthly: number;
  goalsCoverage: number;
  goals: AllowanceGoal[];
  /** Sum of `incomePct` across INVESTMENTS budgets that use a share of income; null when none does. */
  investmentIncomePct: number | null;
  /** Sum of `stretchTarget` across INVESTMENTS budgets. 0 when none is set. */
  stretchTarget: number;
  /** max(0, invested − investmentFloor): progress toward the stretch. */
  stretchInvested: number;
  /** min(stretchTarget − stretchInvested, max(0, stillAvailable)): how much of the stretch fits in today's slack. */
  stretchAffordable: number;
}

export interface ReceiptExtraction {
  merchant: string | null;
  amount: number | null;
  date: string | null;
  suggestedCategoryId: string | null;
  suggestedCategoryName: string | null;
}

export interface ImportRow {
  /** Stable id within this preview (row index). */
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  description: string | null;
  amount: number; // positive
  type: TransactionType;
  suggestedCategoryId: string | null;
  suggestedCategoryName: string | null;
  /** Detected "N of M" installment marker, if any. */
  installment: { number: number; total: number } | null;
  /** A matching transaction already exists — pre-excluded in the UI. */
  duplicate: boolean;
}

export interface ImportPreview {
  rows: ImportRow[];
  /** Card name/brand detected in the file, to pre-fill the new-card form. */
  detectedCard: { name: string | null; brand: string | null } | null;
  warnings: string[];
  /** False when AI was unavailable and the preview degraded to manual categories. */
  aiAssisted: boolean;
}

export interface ImportCommitResult {
  transactionsCreated: number;
  installmentPurchasesCreated: number;
  cardCreated: boolean;
}

export interface Transaction {
  id: string;
  userId: string;
  categoryId: string;
  creditCardId: string | null;
  installmentPurchaseId: string | null;
  installmentNumber: number | null;
  recurringGroupId: string | null;
  recurrenceFrequency: RecurrenceFrequency | null;
  tags: string[];
  fundId: string | null;
  /**
   * Set when this row is the money an investment, an aporte/resgate or a
   * cofrinho deposit moved — written by that record, deleted with it. One of
   * the three at most; the UI marks these rows, and the allowance reads the
   * investment itself rather than counting them again.
   */
  investmentId: string | null;
  investmentMovementId: string | null;
  fundContributionId: string | null;
  creditCardName: string | null;
  /**
   * True when this row is a parcela of a purchase the user is only considering.
   * The row is an ordinary PLANNED transaction and counts everywhere a real one
   * does — this only lets the UI mark it as not-yet-bought.
   */
  installmentIsPlanned: boolean;
  title: string;
  description: string | null;
  amount: number;
  date: Date;
  type: TransactionType;
  status: TransactionStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreditCard {
  id: string;
  userId: string;
  name: string;
  brand: string | null;
  creditLimit: number;
  closingDay: number;
  dueDay: number;
  color: string | null;
  icon: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * One card's statement (fatura) closing in a month, and how much of its limit is
 * taken. Dates are calendar dates as `YYYY-MM-DD`.
 */
export interface CreditCardStatement {
  creditCardId: string;
  /** First day of the cycle: the day after the previous month's closing day. */
  cycleStart: string;
  /** Last day of the cycle: the closing day in the month asked for. */
  cycleEnd: string;
  /** When this statement must be paid. */
  dueDate: string;
  /** Every expense on the card dated in the cycle, any status. */
  statementTotal: number;
  /** The part of `statementTotal` already paid. */
  statementPaid: number;
  /** Every unpaid (planned or overdue) expense on the card, any date; planned purchases left out. */
  usedLimit: number;
  /** Unpaid parcelas of planned installment purchases on the card: not in `usedLimit`. */
  plannedPurchases: number;
}

export interface InstallmentPurchase {
  id: string;
  userId: string;
  creditCardId: string | null;
  fundId: string | null;
  title: string;
  description: string | null;
  totalAmount: number;
  numInstallments: number;
  firstInstallmentDate: Date;
  /** True while the purchase is only being considered — see `isPlanned` in the docs. */
  isPlanned: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Investment {
  id: string;
  userId: string;
  parentId: string | null;
  name: string;
  type: InvestmentType;
  amount: number;
  date: Date;
  isPlanned: boolean;
  notes: string | null;
  currentValue?: number | null;
  valueUpdatedAt?: Date | null;
  /** Where the user wants this position to get to — the goal its value is measured against. */
  targetValue?: number | null;
  institution?: string | null;
  maturityDate?: Date | null;
  liquidity?: Liquidity | null;
  quantity?: number | null;
  unitPrice?: number | null;
  benchmarkType?: BenchmarkType | null;
  benchmarkValue?: number | null;
  budgetGroupId?: string | null;
  createdAt: Date;
  updatedAt: Date;
  movements?: InvestmentMovement[];
  totalAmount?: number;
  /** currentValue − totalAmount (cost basis). Present only when currentValue is set. */
  returnAmount?: number;
  /** returnAmount / totalAmount, as a decimal (0.05 = +5%). */
  returnPercent?: number;
  /** Money-weighted annualized return (XIRR), as a decimal (0.16 = 16% p.a.). Null until marked-to-market. */
  xirr?: number | null;
}

export interface InvestmentMovement {
  id: string;
  userId: string;
  investmentId: string;
  type: MovementType;
  amount: number;
  date: Date;
  isPlanned: boolean;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * What the investment summary's "% of CDI" was measured against: the CDI the
 * Banco Central says was paid over the holding period ("history"), the latest
 * CDI rate it published, when that history could not be fetched ("current"), or
 * the API's built-in rate, when the market-rate lookups are off or none has
 * worked yet ("builtIn").
 */
export type CdiPercentBase = "history" | "current" | "builtIn";

export interface Fund {
  id: string;
  userId: string;
  parentId: string | null;
  name: string;
  description: string | null;
  amount: number;
  targetAmount: number | null;
  deadline: Date | null;
  categoryId: string | null;
  budgetGroupId?: string | null;
  date: Date;
  isPlanned?: boolean;
  createdAt: Date;
  updatedAt: Date;
  contributions?: FundContribution[];
  totalAmount?: number;
  spent?: number;
  available?: number;
}

export interface FundContribution {
  id: string;
  userId: string;
  parentId: string;
  name: string;
  description: string | null;
  amount: number;
  categoryId: string | null;
  date: Date;
  isPlanned: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PurchaseWishlistItem {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  price: number;
  plannedDate: Date;
  category: "SHORT_TERM" | "LONG_TERM";
  tier: "ESSENTIAL" | "QUALITY_OF_LIFE" | "LUXURY";
  /** How the user plans to pay. Null = not decided yet. */
  paymentMethod: WishlistPaymentMethod | null;
  /** How many installments the price is split into. 1 = paid in one go. */
  installments: number;
  purchased: boolean;
  /**
   * When the item was marked purchased. Null when it isn't purchased, or when it
   * was bought before this was recorded — never fall back to `updatedAt`, which
   * every later edit (a reorder rewrites every row) moves to today.
   */
  purchasedAt: Date | null;
  position: number;
  fundId: string | null;
  /** The transaction this item is scheduled as, if any. Null = unscheduled idea. */
  transactionId: string | null;
  /**
   * The purchase list this entry stands for, if any. Its price and title follow
   * the list, so the price can't be edited here.
   */
  purchaseListId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PurchaseListItem {
  id: string;
  userId: string;
  listId: string;
  name: string;
  /** Price of one unit; the line total is unitPrice × quantity. */
  unitPrice: number;
  quantity: number;
  bought: boolean;
  store: string | null;
  link: string | null;
  notes: string | null;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PurchaseList {
  id: string;
  userId: string;
  name: string;
  notes: string | null;
  /** Items in display order (by position). */
  items: PurchaseListItem[];
  /** Sum of unitPrice × quantity over every item, bought or not. */
  total: number;
  /** The part of `total` already ticked as bought. */
  boughtTotal: number;
  /** The wishlist entry this list is planned as; null = not planned in any month. */
  wishlistItemId: string | null;
  /** That entry's planned date; null when not planned. */
  plannedDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PlannedVsRealized {
  plannedExpenses: number;
  realizedExpenses: number;
  plannedIncome: number;
  realizedIncome: number;
  overdueExpenses: number;
  overdueIncome: number;
}

export interface MonthlySummary {
  month: string;
  totalIncome: number;
  totalExpenses: number;
  totalInvestments: number;
  balance: number;
  plannedVsRealized: PlannedVsRealized;
  expensesByCategory: Array<{
    categoryId: string;
    categoryName: string;
    color: string | null;
    total: number;
  }>;
  receivablesByCategory: Array<{
    categoryId: string;
    categoryName: string;
    color: string | null;
    total: number;
  }>;
  budgetGroupSummary: BudgetGroupSummary[];
}

/**
 * The user's Google Drive link, as `GET /api/google-drive` reports it.
 * `available` is false when the server has no Google OAuth client configured.
 */
export interface GoogleDriveStatus {
  available: boolean;
  connected: boolean;
  googleEmail: string | null;
  autoSync: boolean;
  /** REVOKED: Google refused the stored access; the user must connect again. */
  status: "ACTIVE" | "REVOKED" | null;
  lastSyncedAt: string | null;
  lastError: string | null;
  folderUrl: string | null;
  syncedMonths: number;
}

/** Result of one sync run. `remaining` months wait for the next run. */
export interface GoogleDriveSyncResult {
  synced: number;
  remaining: number;
}
