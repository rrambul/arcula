"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import type { InstallmentPurchase } from "@arcula/shared-types";
import { toMonthString } from "@arcula/shared-utils";
import {
  useInstallmentPurchases,
  type InstallmentPurchaseWithDetails,
} from "../api/use-installments";
import { getPurchaseStage, type CreditCardLookup } from "../lib/installments";
import { hasOverdueInstallment, overdueFirst, overdueSummary } from "../lib/installment-overview";
import { useInstallmentView } from "../use-installment-view";
import { useCreditCards } from "@/features/credit-cards";
import { InstallmentFormDialog } from "./installment-form-dialog";
import { InstallmentTable } from "./installment-table";
import { InstallmentTransactionsDialog } from "./installment-transactions-dialog";
import { FIRST_PURCHASE_TOUR, InstallmentCard } from "./installment-card";
import { InstallmentStats, InstallmentStatsSkeleton } from "./installment-stats";
import { InstallmentTimelineGrid } from "./installment-timeline-grid";
import { InstallmentMonthView } from "./installment-month-view";
import { InstallmentEmptyState, type InstallmentFilters } from "./installment-empty-states";
import { InstallmentFirstRun } from "./installment-first-run";
import { InstallmentListHeader } from "./installment-list-header";
import { InstallmentOverdueAlert } from "./installment-overdue-alert";
import { InstallmentToolbar } from "./installment-toolbar";
import type { InstallmentRowActions } from "./installment-actions-menu";
import { ConfirmPurchaseDialog, DeleteInstallmentDialog } from "./installment-purchase-dialogs";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { LoadErrorAlert } from "@/components/ui/load-error-alert";
import { useSelectedMonth } from "@/lib/stores/month-store";
import { useDialogState } from "@/lib/use-dialog-state";
import { usePatchState } from "@/lib/use-patch-state";
import { CardGridSkeleton } from "@/components/ui/page-skeleton";

export function InstallmentList() {
  const t = useTranslations("installments");
  const { data: purchases, isLoading, error, refetch } = useInstallmentPurchases();
  const { data: creditCards } = useCreditCards();
  const dialog = useDialogState<{
    create: undefined;
    edit: InstallmentPurchase;
    delete: InstallmentPurchase;
    manage: InstallmentPurchaseWithDetails;
    confirm: InstallmentPurchaseWithDetails;
  }>();
  const editTarget = dialog.targetOf("edit");
  const manageTarget = dialog.targetOf("manage");
  const [viewMode, setViewMode] = useInstallmentView();
  const [{ tab, search, multiOnly, overdueOnly }, patchList] = usePatchState({
    tab: "active",
    search: "",
    multiOnly: false,
    overdueOnly: false,
  });
  const month = useSelectedMonth();

  const creditCardMap = useMemo<CreditCardLookup>(
    () => new Map(creditCards?.map((c) => [c.id, { name: c.name, color: c.color }])),
    [creditCards],
  );

  // A 1x purchase is a purchase, not a plan: it lands here because it went on a
  // card, but it never answers "what am I still paying off over the next
  // months". Counting both halves lets the toggle label say how many are split
  // and lets the toggle stay hidden when there's nothing to hide.
  const splitCounts = useMemo(() => {
    const single = purchases?.filter((p) => p.numInstallments <= 1).length ?? 0;
    return { single, multi: (purchases?.length ?? 0) - single };
  }, [purchases]);

  const overdue = useMemo(() => overdueSummary(purchases ?? []), [purchases]);

  const filters: InstallmentFilters = {
    term: search.trim(),
    multiOnly,
    overdueOnly,
    active: search.trim() !== "" || multiOnly || overdueOnly,
    clear: () => patchList({ search: "", multiOnly: false, overdueOnly: false }),
  };

  // Search, the 2x+ toggle and "only overdue" narrow every view — cards, table,
  // timeline and month — by purchase title or the card it's on ("everything I
  // put on Nubank"). The summary tiles above stay whole-portfolio: they answer
  // "what do I owe", which a search box shouldn't quietly redefine.
  const visiblePurchases = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!purchases) return [];
    if (!term && !multiOnly && !overdueOnly) return purchases;
    return purchases.filter((p) => {
      if (multiOnly && p.numInstallments <= 1) return false;
      if (overdueOnly && !hasOverdueInstallment(p)) return false;
      if (!term) return true;
      const cardName = p.creditCardId ? creditCardMap.get(p.creditCardId)?.name : undefined;
      return (
        p.title.toLowerCase().includes(term) || (cardName?.toLowerCase().includes(term) ?? false)
      );
    });
  }, [purchases, search, multiOnly, overdueOnly, creditCardMap]);

  // Tab counts follow the search and the toggle, so a tab never promises more
  // than it shows.
  const tabCounts = useMemo(() => {
    const counts = { active: 0, completed: 0, planned: 0, all: visiblePurchases.length };
    for (const p of visiblePurchases) counts[getPurchaseStage(p)] += 1;
    return counts;
  }, [visiblePurchases]);

  // What is late leads the active tab, whatever the order below it.
  const tabPurchases = useMemo(() => {
    if (tab === "all") return visiblePurchases;
    const inTab = visiblePurchases.filter((p) => getPurchaseStage(p) === tab);
    return tab === "active" ? overdueFirst(inTab) : inTab;
  }, [visiblePurchases, tab]);

  const openCreate = () => dialog.open("create");
  const isEmpty = !isLoading && !error && (purchases?.length ?? 0) === 0;
  const header = (
    <InstallmentListHeader
      onCreate={openCreate}
      hideCreate={isEmpty}
      withMonth={viewMode === "month" && !isLoading && !error && !isEmpty}
    />
  );
  // In every state: the header's button opens it while the list still loads.
  const createDialog = (
    <InstallmentFormDialog
      open={dialog.isOpen("create")}
      onOpenChange={dialog.onOpenChange("create")}
    />
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        {header}
        <InstallmentStatsSkeleton />
        <CardGridSkeleton count={3} />
        {createDialog}
      </div>
    );
  }

  if (error || !purchases || purchases.length === 0) {
    return (
      <div className="space-y-6">
        {header}
        {error ? (
          <LoadErrorAlert message={t("loadError")} onRetry={() => void refetch()} error={error} />
        ) : (
          <InstallmentFirstRun onCreate={openCreate} />
        )}
        {createDialog}
      </div>
    );
  }

  const rowActions: InstallmentRowActions = {
    onEdit: (p) => dialog.open("edit", p),
    onDelete: (p) => dialog.open("delete", p),
    onManage: (p) => dialog.open("manage", p),
    onConfirm: (p) => dialog.open("confirm", p),
  };

  return (
    <div className="space-y-5">
      {header}

      <InstallmentStats purchases={purchases} />

      <InstallmentOverdueAlert
        summary={overdue}
        showingOnlyOverdue={overdueOnly}
        onToggle={() => {
          // The month view lists one month's parcelas, so a late one from an
          // earlier month would not show there: open the table instead.
          if (!overdueOnly && viewMode === "month") setViewMode("table");
          patchList((prev) => ({ overdueOnly: !prev.overdueOnly, tab: "active" }));
        }}
      />

      <InstallmentToolbar
        search={search}
        onSearchChange={(next) => patchList({ search: next })}
        multiOnly={multiOnly}
        onToggleMultiOnly={() => patchList((prev) => ({ multiOnly: !prev.multiOnly }))}
        multiCount={splitCounts.multi}
        showMultiToggle={splitCounts.single > 0}
        viewMode={viewMode}
        onViewChange={setViewMode}
      />

      {/* Cards + table views, both filtered by the same tabs. The timeline and
          the month view say in their header what they show instead. */}
      {(viewMode === "cards" || viewMode === "table") && (
        <Tabs value={tab} onValueChange={(next) => patchList({ tab: next })}>
          <TabsList className="flex w-full justify-start overflow-x-auto sm:inline-flex sm:w-auto">
            <TabsTrigger value="active" className="shrink-0 px-2.5 sm:px-3">
              {t("activeTab", { count: tabCounts.active })}
            </TabsTrigger>
            <TabsTrigger value="completed" className="shrink-0 px-2.5 sm:px-3">
              {t("completedTab", { count: tabCounts.completed })}
            </TabsTrigger>
            {tabCounts.planned > 0 && (
              <TabsTrigger value="planned" className="shrink-0 px-2.5 sm:px-3">
                {t("plannedTab", { count: tabCounts.planned })}
              </TabsTrigger>
            )}
            <TabsTrigger value="all" className="shrink-0 px-2.5 sm:px-3">
              {t("allTab", { count: tabCounts.all })}
            </TabsTrigger>
          </TabsList>

          <TabsContent value={tab}>
            {tabPurchases.length === 0 ? (
              <InstallmentEmptyState tab={tab} filters={filters} onCreateClick={openCreate} />
            ) : viewMode === "table" ? (
              <InstallmentTable
                purchases={tabPurchases}
                creditCardMap={creditCardMap}
                pinOverdue={tab === "active"}
                {...rowActions}
                firstRowTour={FIRST_PURCHASE_TOUR}
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {tabPurchases.map((p, i) => (
                  <InstallmentCard
                    key={p.id}
                    purchase={p}
                    creditCard={p.creditCardId ? creditCardMap.get(p.creditCardId) : undefined}
                    {...rowActions}
                    dataTour={i === 0 ? FIRST_PURCHASE_TOUR : undefined}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}

      {viewMode === "grid" && (
        <InstallmentTimelineGrid
          purchases={visiblePurchases}
          creditCardMap={creditCardMap}
          currentMonth={toMonthString(new Date())}
          filters={filters}
          onCreateClick={openCreate}
        />
      )}

      {viewMode === "month" && (
        <InstallmentMonthView
          purchases={visiblePurchases}
          month={month}
          creditCardMap={creditCardMap}
          filters={filters}
        />
      )}

      {/* Dialogs */}
      {createDialog}

      <InstallmentFormDialog
        open={!!editTarget}
        onOpenChange={dialog.onOpenChange("edit")}
        purchase={editTarget ?? undefined}
      />

      <InstallmentTransactionsDialog
        purchase={manageTarget}
        open={!!manageTarget}
        onOpenChange={dialog.onOpenChange("manage")}
      />

      <ConfirmPurchaseDialog
        purchase={dialog.targetOf("confirm")}
        onClose={dialog.onClose("confirm")}
      />
      <DeleteInstallmentDialog
        purchase={dialog.targetOf("delete")}
        onClose={dialog.onClose("delete")}
      />
    </div>
  );
}
