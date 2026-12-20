import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AnomaliesResult,
  BenchmarkType,
  BudgetGroup,
  BudgetGroupSource,
  BudgetRecommendations,
  CashflowForecast,
  Category,
  CategorySuggestion,
  CategoryType,
  AssistantMemory,
  ChatMessage,
  ChatResponse,
  ChatThread,
  ChatThreadDetail,
  ProposedAction,
  CreditCard,
  Feedback,
  FeedbackType,
  Fund,
  HealthScore,
  InstallmentPurchase,
  Investment,
  InvestmentType,
  Liquidity,
  MonthlySummary,
  MovementType,
  Profile,
  PurchaseWishlistItem,
  ReceiptExtraction,
  RecurrenceFrequency,
  SpendingInsights,
  Transaction,
  TransactionStatus,
  TransactionType,
  WishlistPaymentMethod,
} from "@arcula/shared-types";
import { apiClient } from "../lib/api";

/** Language for AI-generated text. The app targets the Brazilian market. */
const AI_LOCALE = "pt-BR";

/** Subset of the investments summary response that the mobile UI uses. */
export interface InvestmentSummary {
  month: string;
  totalActive: number;
  totalPlanned: number;
  projectedTotal: number;
  activeCount: number;
  /** 12-month projection of the positions whose benchmark is CDI; the others are left out. */
  activeCdiYield: {
    annualRate: number;
    /** Money in CDI-linked positions: 0 when no position follows CDI. */
    invested: number;
    projectedTotal12m: number;
    projectedYield12m: number;
  };
}

/** Minimal payload for creating a transaction (mirrors the API's create schema). */
export interface NewTransaction {
  categoryId: string;
  title: string;
  amount: number;
  date: string;
  type: TransactionType;
  status: TransactionStatus;
  description?: string | null;
  tags?: string[];
  creditCardId?: string | null;
  fundId?: string | null;
  recurrenceFrequency?: RecurrenceFrequency | null;
  recurrenceEndDate?: string | null;
}

/** Minimal payload for creating a savings fund. */
export interface NewFund {
  name: string;
  amount: number;
  targetAmount?: number | null;
  date: string;
  description?: string | null;
  deadline?: string | null;
  categoryId?: string | null;
}

/** Minimal payload for adding a contribution to a fund. */
export interface NewFundContribution {
  amount: number;
  date: string;
  description?: string | null;
  isPlanned: boolean;
}

/** Optional position metadata shared by the create and update investment payloads. */
export interface InvestmentMetadata {
  targetValue?: number | null;
  institution?: string | null;
  maturityDate?: string | null;
  liquidity?: Liquidity | null;
  quantity?: number | null;
  unitPrice?: number | null;
  benchmarkType?: BenchmarkType | null;
  benchmarkValue?: number | null;
}

/** Minimal payload for creating an investment. */
export interface NewInvestment extends InvestmentMetadata {
  name: string;
  type: InvestmentType;
  amount: number;
  date: string;
  isPlanned: boolean;
  notes?: string | null;
}

/** Minimal payload for adding a contribution to an investment. */
export interface NewInvestmentContribution {
  amount: number;
  date: string;
  isPlanned: boolean;
  notes?: string | null;
}

export function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: () => apiClient.get<Profile>("/profile"),
    staleTime: 1000 * 60 * 5,
  });
}

export function useTransactions(month: string) {
  return useQuery({
    queryKey: ["transactions", month],
    queryFn: () => apiClient.get<Transaction[]>(`/transactions?month=${month}`),
  });
}

/**
 * One transaction to edit. There is no GET /transactions/:id, so this reads the
 * row's month list (same key and query as `useTransactions`): a cached list
 * answers at once, else the month is fetched. Disabled without an id or month.
 * `data` is undefined while loading and `null` when the month has no such row.
 */
export function useTransactionForEdit(id: string | undefined, month: string | undefined) {
  return useQuery({
    queryKey: ["transactions", month],
    queryFn: () => apiClient.get<Transaction[]>(`/transactions?month=${month}`),
    enabled: !!id && !!month,
    select: (rows: Transaction[]) => rows.find((t) => t.id === id) ?? null,
  });
}

/**
 * One row of a list to edit, read through the list's own query (same key and
 * request as the list hook): a cached list answers at once, else it is
 * fetched. Disabled without an id. `data` is undefined while loading and
 * `null` when the list has no such row.
 */
function useListRowForEdit<T extends { id: string }>(
  queryKey: string,
  path: string,
  id: string | undefined,
) {
  return useQuery({
    queryKey: [queryKey],
    queryFn: () => apiClient.get<T[]>(path),
    enabled: !!id,
    select: (rows: T[]) => rows.find((row) => row.id === id) ?? null,
  });
}

/** One investment to edit; see `useListRowForEdit`. */
export function useInvestmentForEdit(id: string | undefined) {
  return useListRowForEdit<Investment>("investments", "/investments", id);
}

/** One goal to edit; see `useListRowForEdit`. */
export function useFundForEdit(id: string | undefined) {
  return useListRowForEdit<Fund>("funds", "/funds", id);
}

/** One credit card to edit; see `useListRowForEdit`. */
export function useCreditCardForEdit(id: string | undefined) {
  return useListRowForEdit<CreditCard>("credit-cards", "/credit-cards", id);
}

/** One wishlist item to edit; see `useListRowForEdit`. */
export function useWishlistItemForEdit(id: string | undefined) {
  return useListRowForEdit<PurchaseWishlistItem>("purchase-wishlist", "/purchase-wishlist", id);
}

/** One category to edit; see `useListRowForEdit`. */
export function useCategoryForEdit(id: string | undefined) {
  return useListRowForEdit<Category>("categories", "/categories", id);
}

/** One installment purchase to show in edit mode; see `useListRowForEdit`. */
export function useInstallmentPurchaseForEdit(id: string | undefined) {
  return useListRowForEdit<InstallmentPurchaseWithDetails>(
    "installment-purchases",
    "/installment-purchases",
    id,
  );
}

export function useMonthlySummary(month: string) {
  return useQuery({
    queryKey: ["summary", month],
    queryFn: () => apiClient.get<MonthlySummary>(`/summary?month=${month}`),
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: () => apiClient.get<Category[]>("/categories"),
    staleTime: 1000 * 60 * 5,
  });
}

export function useFunds() {
  return useQuery({
    queryKey: ["funds"],
    queryFn: () => apiClient.get<Fund[]>("/funds"),
  });
}

export function useCreditCards() {
  return useQuery({
    queryKey: ["credit-cards"],
    queryFn: () => apiClient.get<CreditCard[]>("/credit-cards"),
  });
}

export function useInvestments() {
  return useQuery({
    queryKey: ["investments"],
    queryFn: () => apiClient.get<Investment[]>("/investments"),
  });
}

export function useInvestmentSummary(month: string) {
  return useQuery({
    queryKey: ["investments", "summary", month],
    queryFn: () => apiClient.get<InvestmentSummary>(`/investments/summary?month=${month}`),
    enabled: !!month,
  });
}

/** An investment or an aporte writes its own transaction into the month. */
function invalidateInvestmentData(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: ["investments"] });
  void queryClient.invalidateQueries({ queryKey: ["summary"] });
  void queryClient.invalidateQueries({ queryKey: ["transactions"] });
  void queryClient.invalidateQueries({ queryKey: ["categories"] });
}

export function useCreateInvestment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NewInvestment) => apiClient.post<Investment>("/investments", input),
    onSuccess: () => invalidateInvestmentData(queryClient),
  });
}

export function useAddInvestmentContribution() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      investmentId,
      input,
    }: {
      investmentId: string;
      input: NewInvestmentContribution;
    }) => apiClient.post<Investment>(`/investments/${investmentId}/contributions`, input),
    onSuccess: () => invalidateInvestmentData(queryClient),
  });
}

/** A goal's opening amount and every contribution write their own transaction into the month. */
function invalidateFundData(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: ["funds"] });
  void queryClient.invalidateQueries({ queryKey: ["summary"] });
  void queryClient.invalidateQueries({ queryKey: ["transactions"] });
  void queryClient.invalidateQueries({ queryKey: ["categories"] });
}

export function useCreateFund() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NewFund) => apiClient.post<Fund>("/funds", input),
    onSuccess: () => invalidateFundData(queryClient),
  });
}

export function useAddFundContribution() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ fundId, input }: { fundId: string; input: NewFundContribution }) =>
      apiClient.post<Fund>(`/funds/${fundId}/contributions`, input),
    onSuccess: () => invalidateFundData(queryClient),
  });
}

/** Invalidates the queries that derive from transaction data. */
function invalidateTransactionData(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: ["transactions"] });
  void queryClient.invalidateQueries({ queryKey: ["summary"] });
}

export function useCreateTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NewTransaction) => apiClient.post<Transaction>("/transactions", input),
    onSuccess: () => invalidateTransactionData(queryClient),
  });
}

export function useUpdateTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<NewTransaction> }) =>
      apiClient.patch<Transaction>(`/transactions/${id}`, input),
    onSuccess: () => {
      invalidateTransactionData(queryClient);
      // Re-pricing an installment payment updates its parent purchase's total.
      void queryClient.invalidateQueries({ queryKey: ["installment-purchases"] });
    },
  });
}

export function useDeleteTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/transactions/${id}`),
    onSuccess: () => {
      invalidateTransactionData(queryClient);
      // Deleting a transaction linked to an installment purchase removes the
      // whole purchase, so refresh the installments list too.
      void queryClient.invalidateQueries({ queryKey: ["installment-purchases"] });
    },
  });
}

/**
 * Marks a batch of transactions with a new status in one go (e.g. paying a
 * credit-card bill — every unpaid charge on the card for the month at once).
 * Sends the whole batch in one request: one PATCH per row hit the API's
 * 10-requests-per-second limit on any bill over ten charges.
 */
export function useMarkTransactionsPaid() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (items: { id: string; status: TransactionStatus }[]) =>
      apiClient.patch<{ updated: number }>("/transactions/status", { items }),
    onSuccess: () => {
      invalidateTransactionData(queryClient);
      // A bill often carries parcelas, so the plans' paid progress moves too.
      void queryClient.invalidateQueries({ queryKey: ["installment-purchases"] });
    },
  });
}

/** Deletes every transaction in a recurring group (this and future instances). */
export function useDeleteRecurringGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (recurringGroupId: string) =>
      apiClient.delete(`/transactions/recurring/${recurringGroupId}`),
    onSuccess: () => invalidateTransactionData(queryClient),
  });
}

/** Suggests a category for a transaction title (fast model; triggered on demand). */
export function useSuggestCategory() {
  return useMutation({
    mutationFn: (args: { title: string; description?: string | null; type: TransactionType }) =>
      apiClient.post<CategorySuggestion>("/categorize", args),
  });
}

export type ReceiptMediaType = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

/** Sends a base64 receipt image to the vision model and returns extracted fields. */
export function useScanReceipt() {
  return useMutation({
    mutationFn: (args: { image: string; mediaType: ReceiptMediaType }) =>
      apiClient.post<ReceiptExtraction>("/receipts/scan", args),
  });
}

// --- Categories -------------------------------------------------------------

/** Minimal payload for creating/updating a category (mirrors the API schema). */
export interface CategoryInput {
  name: string;
  type: CategoryType;
  icon?: string | null;
  color?: string | null;
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CategoryInput) => apiClient.post<Category>("/categories", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["categories"] }),
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<CategoryInput> }) =>
      apiClient.patch<Category>(`/categories/${id}`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["categories"] }),
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/categories/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["categories"] });
      void queryClient.invalidateQueries({ queryKey: ["transactions"] });
      void queryClient.invalidateQueries({ queryKey: ["summary"] });
    },
  });
}

// --- Credit cards -----------------------------------------------------------

/** Minimal payload for creating/updating a credit card. */
export interface CreditCardInput {
  name: string;
  brand?: string | null;
  creditLimit: number;
  closingDay: number;
  dueDay: number;
  color?: string | null;
  icon?: string | null;
}

export function useCreateCreditCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreditCardInput) => apiClient.post<CreditCard>("/credit-cards", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["credit-cards"] }),
  });
}

export function useUpdateCreditCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<CreditCardInput> }) =>
      apiClient.patch<CreditCard>(`/credit-cards/${id}`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["credit-cards"] }),
  });
}

export function useDeleteCreditCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/credit-cards/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["credit-cards"] }),
  });
}

// --- Budget groups ----------------------------------------------------------

export function useBudgetGroups() {
  return useQuery({
    queryKey: ["budget-groups"],
    queryFn: () => apiClient.get<BudgetGroup[]>("/budget-groups"),
  });
}

/** Minimal payload for creating/updating a budget group. */
export interface BudgetGroupInput {
  name: string;
  monthlyTarget: number;
  icon?: string | null;
  color?: string | null;
  sourceType?: BudgetGroupSource;
  /** INVESTMENTS only: the month's target as a share (0–100) of expected income. */
  incomePct?: number | null;
  /** INVESTMENTS only: extra aporte wanted when the month has slack. */
  stretchTarget?: number | null;
}

function invalidateBudgetGroupData(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: ["budget-groups"] });
  void queryClient.invalidateQueries({ queryKey: ["summary"] });
}

export function useCreateBudgetGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: BudgetGroupInput) => apiClient.post<BudgetGroup>("/budget-groups", input),
    onSuccess: () => invalidateBudgetGroupData(queryClient),
  });
}

export function useUpdateBudgetGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<BudgetGroupInput> }) =>
      apiClient.patch<BudgetGroup>(`/budget-groups/${id}`, input),
    onSuccess: () => invalidateBudgetGroupData(queryClient),
  });
}

export function useDeleteBudgetGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/budget-groups/${id}`),
    onSuccess: () => invalidateBudgetGroupData(queryClient),
  });
}

export function useAssignBudgetCategories() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, categoryIds }: { id: string; categoryIds: string[] }) =>
      apiClient.patch<BudgetGroup>(`/budget-groups/${id}/categories`, { categoryIds }),
    onSuccess: () => {
      invalidateBudgetGroupData(queryClient);
      void queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
  });
}

export function useAssignBudgetInvestments() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, investmentIds }: { id: string; investmentIds: string[] }) =>
      apiClient.patch<BudgetGroup>(`/budget-groups/${id}/investments`, { investmentIds }),
    onSuccess: () => {
      invalidateBudgetGroupData(queryClient);
      void queryClient.invalidateQueries({ queryKey: ["investments"] });
    },
  });
}

export function useAssignBudgetFunds() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, fundIds }: { id: string; fundIds: string[] }) =>
      apiClient.patch<BudgetGroup>(`/budget-groups/${id}/funds`, { fundIds }),
    onSuccess: () => {
      invalidateBudgetGroupData(queryClient);
      void queryClient.invalidateQueries({ queryKey: ["funds"] });
    },
  });
}

// --- Installment purchases --------------------------------------------------

export interface InstallmentTransaction {
  id: string;
  installmentNumber: number | null;
  amount: number;
  date: string;
  status: string;
  title: string;
}

export interface InstallmentPurchaseWithDetails extends InstallmentPurchase {
  transactions: InstallmentTransaction[];
  paidCount: number;
}

/** Minimal payload for creating an installment purchase. */
export interface NewInstallmentPurchase {
  title: string;
  description?: string | null;
  totalAmount: number;
  numInstallments: number;
  firstInstallmentDate: string;
  categoryId: string;
  creditCardId?: string | null;
  fundId?: string | null;
  markElapsedAsPaid?: boolean;
  /** A purchase still being weighed up: the parcelas are created either way. */
  isPlanned?: boolean;
}

export function useInstallmentPurchases() {
  return useQuery({
    queryKey: ["installment-purchases"],
    queryFn: () => apiClient.get<InstallmentPurchaseWithDetails[]>("/installment-purchases"),
  });
}

function invalidateInstallmentData(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: ["installment-purchases"] });
  void queryClient.invalidateQueries({ queryKey: ["transactions"] });
  void queryClient.invalidateQueries({ queryKey: ["summary"] });
}

export function useCreateInstallmentPurchase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NewInstallmentPurchase) =>
      apiClient.post<InstallmentPurchase>("/installment-purchases", input),
    onSuccess: () => invalidateInstallmentData(queryClient),
  });
}

export function useDeleteInstallmentPurchase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/installment-purchases/${id}`),
    onSuccess: () => invalidateInstallmentData(queryClient),
  });
}

/** Turns a purchase the user was considering into one they actually made. */
export function useConfirmInstallmentPurchase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiClient.post<InstallmentPurchase>(`/installment-purchases/${id}/confirm`, {
        markElapsedAsPaid: true,
      }),
    onSuccess: () => invalidateInstallmentData(queryClient),
  });
}

/** Deletes several parcelas of one purchase; its total and length follow. */
export function useBulkDeleteInstallmentTransactions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ids }: { id: string; ids: string[] }) =>
      apiClient.post<{ deleted: number; numInstallments: number; totalAmount: number }>(
        `/installment-purchases/${id}/transactions/bulk-delete`,
        { select: { ids } },
      ),
    onSuccess: () => invalidateInstallmentData(queryClient),
  });
}

// --- Purchase wishlist ------------------------------------------------------

/** Minimal payload for creating a wishlist item. */
export interface NewWishlistItem {
  title: string;
  description?: string | null;
  price: number;
  category: "SHORT_TERM" | "LONG_TERM";
  tier: "ESSENTIAL" | "QUALITY_OF_LIFE" | "LUXURY";
  /** How the user plans to pay; null = not decided yet. */
  paymentMethod?: WishlistPaymentMethod | null;
  /** How many installments the price is split into; 1 = paid in one go. */
  installments?: number;
  plannedDate: string;
  fundId?: string | null;
}

export type WishlistItemUpdate = Partial<NewWishlistItem> & { purchased?: boolean };

export function usePurchaseWishlist() {
  return useQuery({
    queryKey: ["purchase-wishlist"],
    queryFn: () => apiClient.get<PurchaseWishlistItem[]>("/purchase-wishlist"),
  });
}

export function useCreateWishlistItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NewWishlistItem) =>
      apiClient.post<PurchaseWishlistItem>("/purchase-wishlist", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["purchase-wishlist"] }),
  });
}

export function useUpdateWishlistItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: WishlistItemUpdate }) =>
      apiClient.patch<PurchaseWishlistItem>(`/purchase-wishlist/${id}`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["purchase-wishlist"] }),
  });
}

export function useDeleteWishlistItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/purchase-wishlist/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["purchase-wishlist"] }),
  });
}

/** Persists a new ordering of wishlist items (ids in display order). */
export function useReorderWishlist() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (orderedIds: string[]) =>
      apiClient.patch<{ success: boolean }>("/purchase-wishlist/reorder", { orderedIds }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["purchase-wishlist"] }),
  });
}

// --- Fund edit / delete -----------------------------------------------------

export interface FundUpdate {
  name?: string;
  description?: string | null;
  amount?: number;
  targetAmount?: number | null;
  deadline?: string | null;
  date?: string;
  isPlanned?: boolean;
  categoryId?: string | null;
}

export function useUpdateFund() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: FundUpdate }) =>
      apiClient.patch<Fund>(`/funds/${id}`, input),
    onSuccess: () => invalidateFundData(queryClient),
  });
}

export function useDeleteFund() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/funds/${id}`),
    onSuccess: () => invalidateFundData(queryClient),
  });
}

/**
 * Batch-updates the amount of several goal contributions at once (each is a
 * child fund row). Runs the PATCHes concurrently and invalidates once.
 */
export function useBatchUpdateFundContributions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (items: { id: string; amount: number }[]) =>
      Promise.all(
        items.map((it) => apiClient.patch<Fund>(`/funds/${it.id}`, { amount: it.amount })),
      ),
    onSuccess: () => invalidateFundData(queryClient),
  });
}

// --- Investment edit / delete / movements -----------------------------------

export interface InvestmentUpdate extends InvestmentMetadata {
  name?: string;
  type?: InvestmentType;
  amount?: number;
  isPlanned?: boolean;
  notes?: string | null;
  currentValue?: number | null;
}

/** Minimal payload for adding a typed movement (aporte, resgate, …). */
export interface NewMovement {
  type: MovementType;
  amount: number;
  date: string;
  isPlanned: boolean;
  notes?: string | null;
}

export function useUpdateInvestment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: InvestmentUpdate }) =>
      apiClient.patch<Investment>(`/investments/${id}`, input),
    onSuccess: () => invalidateInvestmentData(queryClient),
  });
}

export function useDeleteInvestment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/investments/${id}`),
    onSuccess: () => invalidateInvestmentData(queryClient),
  });
}

export function useAddMovement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ investmentId, input }: { investmentId: string; input: NewMovement }) =>
      apiClient.post<Investment>(`/investments/${investmentId}/movements`, input),
    onSuccess: () => invalidateInvestmentData(queryClient),
  });
}

export function useUpdateMovement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      investmentId,
      movementId,
      input,
    }: {
      investmentId: string;
      movementId: string;
      input: Partial<NewMovement>;
    }) =>
      apiClient.patch<Investment>(`/investments/${investmentId}/movements/${movementId}`, input),
    onSuccess: () => invalidateInvestmentData(queryClient),
  });
}

export function useDeleteMovement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ investmentId, movementId }: { investmentId: string; movementId: string }) =>
      apiClient.delete(`/investments/${investmentId}/movements/${movementId}`),
    onSuccess: () => invalidateInvestmentData(queryClient),
  });
}

/**
 * Batch-updates the amount of several movements (aportes/resgates/proventos) on
 * one investment at once. Runs the PATCHes concurrently and invalidates once.
 */
export function useBatchUpdateMovements() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      investmentId,
      items,
    }: {
      investmentId: string;
      items: { movementId: string; amount: number }[];
    }) =>
      Promise.all(
        items.map((it) =>
          apiClient.patch<Investment>(`/investments/${investmentId}/movements/${it.movementId}`, {
            amount: it.amount,
          }),
        ),
      ),
    onSuccess: () => invalidateInvestmentData(queryClient),
  });
}

// --- Profile (edit / export / delete) ---------------------------------------

export interface ProfileUpdate {
  displayName?: string;
  currency?: string;
  /** ISO timestamp marking onboarding complete (null clears it). */
  onboardedAt?: string | null;
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ProfileUpdate) => apiClient.patch<Profile>("/profile", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["profile"] }),
  });
}

export function useExportData() {
  return useMutation({
    mutationFn: () => apiClient.get<unknown>("/profile/export"),
  });
}

export function useDeleteAccount() {
  return useMutation({
    mutationFn: () => apiClient.delete("/profile"),
  });
}

// --- Feedback ---------------------------------------------------------------

/** Minimal payload for submitting feedback. */
export interface NewFeedback {
  type: FeedbackType;
  message: string;
  appVersion?: string | null;
}

export function useSubmitFeedback() {
  return useMutation({
    mutationFn: (input: NewFeedback) => apiClient.post<Feedback>("/feedback", input),
  });
}

// --- AI assistant (chat) ----------------------------------------------------

/**
 * Sends the conversation and returns the answer. Omitting `threadId` starts a
 * new conversation; the reply carries the id back so the next turn continues it.
 */
export function useSendChat() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ messages, threadId }: { messages: ChatMessage[]; threadId?: string }) =>
      apiClient.post<ChatResponse>(`/chat?locale=${encodeURIComponent(AI_LOCALE)}`, {
        messages,
        threadId,
      }),
    onSuccess: () => {
      // The exchange was stored server-side, so history and memory may have moved on.
      void queryClient.invalidateQueries({ queryKey: ["chat-threads"] });
      void queryClient.invalidateQueries({ queryKey: ["assistant-memories"] });
    },
  });
}

/** The user's saved conversations, newest first. Shared with the web app. */
export function useChatThreads() {
  return useQuery({
    queryKey: ["chat-threads"],
    queryFn: () => apiClient.get<ChatThread[]>("/chat/threads"),
  });
}

/** One conversation with its messages. Idle until a thread is picked. */
export function useChatThread(threadId: string | null) {
  return useQuery({
    queryKey: ["chat-thread", threadId],
    queryFn: () => apiClient.get<ChatThreadDetail>(`/chat/threads/${threadId}`),
    enabled: Boolean(threadId),
  });
}

export function useDeleteChatThread() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/chat/threads/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["chat-threads"] });
    },
  });
}

// --- Assistant write proposals ----------------------------------------------

/** Query keys invalidated once a confirmed action writes to the user's data. */
const WRITE_AFFECTED_KEYS = [
  ["transactions"],
  ["summary"],
  ["categories"],
  ["funds"],
  ["purchase-wishlist"],
  ["budget-groups"],
];

/** Writes the assistant is waiting on, across every conversation. */
export function usePendingActions() {
  return useQuery({
    queryKey: ["chat-actions"],
    queryFn: () => apiClient.get<ProposedAction[]>("/chat/actions"),
  });
}

/**
 * Approves a proposed write. Only the id is sent — the payload lives
 * server-side, so nothing here can differ from what the user was shown.
 */
export function useConfirmProposedAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiClient.post<ProposedAction>(
        `/chat/actions/${id}/confirm?locale=${encodeURIComponent(AI_LOCALE)}`,
        {},
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["chat-actions"] });
      for (const key of WRITE_AFFECTED_KEYS) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
    },
  });
}

export function useRejectProposedAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.post<ProposedAction>(`/chat/actions/${id}/reject`, {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["chat-actions"] });
    },
  });
}

// --- AI assistant memory ----------------------------------------------------

export type AssistantMemoryKind = AssistantMemory["kind"];

/** Everything the assistant remembers about the user across conversations. */
export function useAssistantMemories() {
  return useQuery({
    queryKey: ["assistant-memories"],
    queryFn: () => apiClient.get<AssistantMemory[]>("/chat/memories"),
  });
}

export function useCreateAssistantMemory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { kind: AssistantMemoryKind; content: string }) =>
      apiClient.post<AssistantMemory>("/chat/memories", input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["assistant-memories"] });
    },
  });
}

export function useDeleteAssistantMemory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/chat/memories/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["assistant-memories"] });
    },
  });
}

// --- AI insights (generated on demand) --------------------------------------

/**
 * On-demand AI result for a month. Like the web's `usePersistedAi`, it never
 * runs automatically (no token spend on load) — the screen calls `refetch()`.
 * Results live in the query cache for the session.
 */
function useAiQuery<T>(feature: string, month: string, path: string) {
  return useQuery({
    queryKey: [feature, month, AI_LOCALE],
    queryFn: () =>
      apiClient.get<T>(`${path}?month=${month}&locale=${encodeURIComponent(AI_LOCALE)}`),
    enabled: false,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
}

export function useInsights(month: string) {
  return useAiQuery<SpendingInsights>("insights", month, "/insights");
}

export function useHealthScore(month: string) {
  return useAiQuery<HealthScore>("health-score", month, "/health-score");
}

export function useAnomalies(month: string) {
  return useAiQuery<AnomaliesResult>("anomalies", month, "/anomalies");
}

export function useCashflowForecast(month: string) {
  return useAiQuery<CashflowForecast>("cashflow-forecast", month, "/cashflow-forecast");
}

export function useBudgetRecommendations(month: string) {
  return useAiQuery<BudgetRecommendations>(
    "budget-recommendations",
    month,
    "/budget-recommendations",
  );
}
