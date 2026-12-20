"use client";

import { useEffect, useMemo, useReducer } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Transaction } from "@arcula/shared-types";
import { TransactionType, TransactionStatus } from "@arcula/shared-types";
import {
  STATUS_VARIANT,
  filterTransactions,
  getNextMonth,
  groupByCategory,
  hasActiveFilters,
  sumAmounts,
  type TransactionFilters,
} from "../lib/transactions";
import { STATUS_LABEL_KEYS } from "../lib/transaction-form";
import { useCategories } from "@/features/categories";
import { useCreditCards } from "@/features/credit-cards";
import { TransactionFormDialog } from "./transaction-form-dialog";
import { useSelectedMonth } from "@/lib/stores/month-store";
import { useUiStore } from "@/lib/stores/ui-store";
import { useDialogState } from "@/lib/use-dialog-state";
import { useToggleSet } from "@/lib/use-toggle-set";
import { formatMonthInline } from "@/lib/month-label";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { initialTransactionView, transactionViewReducer } from "../lib/transaction-view";
import { useTransactionListView } from "../use-transaction-list-view";
import { useMarkDone } from "../use-mark-done";
import { useTransactionMonth } from "../use-transaction-month";
import { useCardBill } from "../use-card-bill";
import { TransactionTable } from "./transaction-table";
import { CategoryHistoryDialog } from "./category-history-dialog";
import { TransactionListHeader } from "./transaction-list-header";
import { TransactionListToolbar } from "./transaction-list-toolbar";
import { TransactionMonthEmpty } from "./transaction-month-empty";
import { TransactionStatusLine } from "./transaction-status-line";
import { TransactionSummaryCards } from "./transaction-summary-cards";
import { TransactionTypeTabs } from "./transaction-type-tabs";
import { TransactionFilterBar } from "./transaction-filter-bar";
import { TransactionCardBill } from "./transaction-card-bill";
import { TransactionGroupedList, TransactionGroupedListSkeleton } from "./transaction-grouped-list";
import { CopyMonthDialog } from "./transaction-copy-month-dialog";
import { DeleteTransactionDialog } from "./transaction-delete-dialog";
import { IconSearch as Search } from "@tabler/icons-react";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadErrorAlert } from "@/components/ui/load-error-alert";

export function TransactionList({
  autoCreate = false,
  initialType,
  initialSearch,
}: {
  autoCreate?: boolean;
  initialType?: TransactionType;
  /** Starts the search box on this text (`?q=`, e.g. from an anomaly on the AI review). */
  initialSearch?: string;
} = {}) {
  const t = useTranslations("transactions");
  const tc = useTranslations("common");
  const locale = useLocale();
  const month = useSelectedMonth();
  const openNewTransaction = useUiStore((s) => s.openNewTransaction);
  const setPageTransactionType = useUiStore((s) => s.setPageTransactionType);
  const [{ tab: activeTab, filters }, dispatchView] = useReducer(
    transactionViewReducer,
    { tab: initialType, search: initialSearch },
    initialTransactionView,
  );
  const dialog = useDialogState<{
    copyMonth: { fromMonth: string; toMonth: string };
    edit: Transaction;
    delete: Transaction;
    history: undefined;
  }>();
  const editTransaction = dialog.targetOf("edit");
  const copyMonth = dialog.targetOf("copyMonth");

  // Quick-add while on this page opens the form on the tab being shown.
  useEffect(() => {
    setPageTransactionType(activeTab);
    return () => setPageTransactionType(undefined);
  }, [activeTab, setPageTransactionType]);

  // Deep link (e.g. /transactions?new=1 from onboarding or a guide) opens the form.
  useEffect(() => {
    if (autoCreate) openNewTransaction(initialType ?? TransactionType.EXPENSE);
  }, [autoCreate, initialType, openNewTransaction]);
  const [collapsedCategories, toggleCategory] = useToggleSet();
  const [savedView, setView] = useTransactionListView();
  // The table needs more width than a phone has: there the groups always show.
  const isMobile = useIsMobile();
  const view = isMobile ? "grouped" : savedView;

  const { transactions, allMonthTransactions, summary, loadFailed, error, isPlaceholder, retry } =
    useTransactionMonth(month, activeTab);
  const { data: categories } = useCategories();
  const { data: cards } = useCreditCards();
  const { markDone, pendingId } = useMarkDone();

  const categoryMap = useMemo(() => new Map(categories?.map((c) => [c.id, c]) ?? []), [categories]);

  const statusLabel: Record<TransactionStatus, string> = {
    [TransactionStatus.PLANNED]: t(STATUS_LABEL_KEYS[TransactionStatus.PLANNED]),
    [TransactionStatus.PAID]: t(STATUS_LABEL_KEYS[TransactionStatus.PAID]),
    [TransactionStatus.RECEIVED]: t(STATUS_LABEL_KEYS[TransactionStatus.RECEIVED]),
    [TransactionStatus.OVERDUE]: t(STATUS_LABEL_KEYS[TransactionStatus.OVERDUE]),
  };

  // The category picked in the filter bar, when it isn't "ALL" — the one whose
  // full history can be opened across every month.
  const historyCategory = useMemo(
    () =>
      filters.categoryId === "ALL"
        ? null
        : (categories?.find((c) => c.id === filters.categoryId) ?? null),
    [filters.categoryId, categories],
  );

  const filteredTransactions = useMemo(
    () => filterTransactions(transactions ?? [], filters),
    [transactions, filters],
  );

  const cardBill = useCardBill(month, filters.cardId);
  const selectedCardName = cards?.find((c) => c.id === filters.cardId)?.name ?? "";

  const groupedTransactions = useMemo(
    () => groupByCategory(filteredTransactions, categoryMap, tc("uncategorized")),
    [filteredTransactions, categoryMap, tc],
  );

  function updateFilters(patch: Partial<TransactionFilters>) {
    dispatchView({ type: "patchFilters", patch });
  }

  function clearFilters() {
    dispatchView({ type: "clearFilters" });
  }

  function changeTab(type: TransactionType) {
    dispatchView({ type: "changeTab", tab: type });
  }

  // The status line's "1 overdue bill": that tab, only its late rows.
  function showOverdue(type: TransactionType) {
    changeTab(type);
    updateFilters({ status: TransactionStatus.OVERDUE });
  }

  const openEdit = (tx: Transaction) => dialog.open("edit", tx);
  const openDelete = (tx: Transaction) => dialog.open("delete", tx);

  const header = (
    <TransactionListHeader
      month={month}
      transactions={allMonthTransactions}
      categoryMap={categoryMap}
      statusLabel={statusLabel}
      onCopyMonth={() =>
        dialog.open("copyMonth", { fromMonth: month, toMonth: getNextMonth(month) })
      }
      onCreate={() => openNewTransaction(activeTab)}
    />
  );

  if (loadFailed) {
    return (
      <>
        {header}
        <LoadErrorAlert
          message={t("loadError", { month: formatMonthInline(month, locale) })}
          error={error}
          onRetry={retry}
        />
      </>
    );
  }

  const filtering = hasActiveFilters(filters);

  return (
    <>
      {header}

      {/* While another month loads, the last one stays on screen, dimmed, so
          the page keeps its scroll position instead of dropping to a skeleton. */}
      <div
        aria-busy={isPlaceholder}
        className={cn("space-y-4 transition-opacity duration-200", isPlaceholder && "opacity-60")}
      >
        <TransactionSummaryCards summary={summary} />

        <TransactionStatusLine
          transactions={allMonthTransactions}
          summary={summary}
          onShowOverdue={showOverdue}
        />

        <TransactionTypeTabs value={activeTab} onChange={changeTab}>
          <TransactionFilterBar
            filters={filters}
            onChange={updateFilters}
            onClear={clearFilters}
            type={activeTab}
            categories={categories}
            cards={cards}
            statusLabel={statusLabel}
            showHistory={!!historyCategory}
            onOpenHistory={() => dialog.open("history")}
          />

          {cardBill && <TransactionCardBill cardName={selectedCardName} bill={cardBill} />}

          {/* Transactions, grouped by category or as a flat sortable table */}
          <section className="space-y-3">
            <TransactionListToolbar
              title={activeTab === TransactionType.EXPENSE ? tc("expenses") : tc("income")}
              filtered={
                filtering && transactions?.length
                  ? { count: filteredTransactions.length, total: sumAmounts(filteredTransactions) }
                  : null
              }
              view={view}
              onViewChange={setView}
            />
            {!transactions ? (
              <TransactionGroupedListSkeleton />
            ) : !transactions.length ? (
              <TransactionMonthEmpty
                month={month}
                type={activeTab}
                monthHasRows={!!allMonthTransactions?.length}
                onAdd={() => openNewTransaction(activeTab)}
                onCopyFrom={(fromMonth) => dialog.open("copyMonth", { fromMonth, toMonth: month })}
              />
            ) : !groupedTransactions.length ? (
              <EmptyState
                icon={Search}
                title={t("noResults")}
                actionLabel={t("clearFilters")}
                onAction={clearFilters}
              />
            ) : view === "table" ? (
              <TransactionTable
                transactions={filteredTransactions}
                categoryMap={categoryMap}
                statusLabel={statusLabel}
                statusVariant={STATUS_VARIANT}
                pendingId={pendingId}
                onEdit={openEdit}
                onDelete={openDelete}
                onMarkDone={markDone}
              />
            ) : (
              <TransactionGroupedList
                groups={groupedTransactions}
                collapsed={collapsedCategories}
                onToggle={toggleCategory}
                statusLabel={statusLabel}
                pendingId={pendingId}
                onEdit={openEdit}
                onDelete={openDelete}
                onMarkDone={markDone}
              />
            )}
          </section>
        </TransactionTypeTabs>
      </div>

      {/* Dialogs */}
      {historyCategory && (
        <CategoryHistoryDialog
          categoryId={historyCategory.id}
          categoryName={historyCategory.name}
          open={dialog.isOpen("history")}
          onOpenChange={dialog.onOpenChange("history")}
        />
      )}

      <CopyMonthDialog
        open={!!copyMonth}
        fromMonth={copyMonth?.fromMonth ?? month}
        toMonth={copyMonth?.toMonth ?? getNextMonth(month)}
        onClose={dialog.onClose("copyMonth")}
      />

      <TransactionFormDialog
        open={!!editTransaction}
        onOpenChange={dialog.onOpenChange("edit")}
        transaction={editTransaction ?? undefined}
      />

      <DeleteTransactionDialog
        transaction={dialog.targetOf("delete")}
        onClose={dialog.onClose("delete")}
      />
    </>
  );
}
