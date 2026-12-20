"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { TransactionType, type PurchaseWishlistItem } from "@arcula/shared-types";
import { toMonthString } from "@arcula/shared-utils";
import { IconShoppingBag as ShoppingBag } from "@tabler/icons-react";
import { usePurchaseWishlist, useUpdateWishlistItem } from "../api/use-purchase-wishlist";
import { groupByPlannedMonth } from "../lib/move-month";
import { availableByMonth, fitByMonth } from "../lib/fit";
import { computeMonthlySpend } from "../lib/monthly";
import { countByTerm, orderWishlistItems, sumPrices } from "../lib/list";
import { boughtExpensePrefill, splitBought } from "../lib/bought";
import { WishlistFormDialog } from "./wishlist-form-dialog";
import { WishlistMonthlySummary } from "./wishlist-monthly-summary";
import { WishlistScheduleDialog } from "./wishlist-schedule-dialog";
import { WishlistPageHeader } from "./wishlist-page-header";
import { WishlistMonthList } from "./wishlist-month-list";
import { WishlistActionsProvider, type WishlistActions } from "./wishlist-actions-context";
import { WishlistPurchasedSection } from "./wishlist-purchased-section";
import { WishlistDeleteDialog } from "./wishlist-delete-dialog";
import { WishlistSkeleton } from "./wishlist-skeleton";
import { useFunds } from "@/features/funds";
import {
  PlanPurchaseListDialog,
  itemCountByListId,
  plannableLists,
  usePurchaseLists,
  type PlanListTarget,
} from "@/features/purchase-lists";
import { useAllowanceByMonths, allowanceMonthsFor, useSafetyMargin } from "@/features/allowance";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { useDialogState } from "@/lib/use-dialog-state";
import { useUiStore } from "@/lib/stores/ui-store";

type WishlistTerm = "SHORT_TERM" | "LONG_TERM";

export function WishlistList() {
  const t = useTranslations("wishlist");
  const tc = useTranslations("common");
  const { data: items, isLoading, error, refetch } = usePurchaseWishlist();
  const { data: funds } = useFunds();
  const { data: purchaseLists } = usePurchaseLists();
  const updateMutation = useUpdateWishlistItem();
  const openNewTransaction = useUiStore((s) => s.openNewTransaction);

  const fundNameById = useMemo(() => {
    const map = new Map<string, string>();
    (funds ?? []).forEach((f) => map.set(f.id, f.name));
    return map;
  }, [funds]);

  const dialog = useDialogState<{
    create: undefined;
    edit: PurchaseWishlistItem;
    schedule: PurchaseWishlistItem;
    delete: PurchaseWishlistItem;
    planList: PlanListTarget;
  }>();
  const editItem = dialog.targetOf("edit") ?? undefined;
  const scheduleItem = dialog.targetOf("schedule") ?? undefined;
  const { open: openDialog } = dialog;
  const [tab, setTab] = useState<WishlistTerm>("SHORT_TERM");

  const orderedItems = useMemo(() => orderWishlistItems(items), [items]);
  const filteredItems = useMemo(
    () => orderedItems.filter((i) => i.category === tab && !i.purchased),
    [orderedItems, tab],
  );

  // Month-grouped view: sections ascending by month, position order within each.
  const monthSections = useMemo(() => groupByPlannedMonth(filteredItems), [filteredItems]);
  // What leaves each month: an item in installments pays one installment a
  // month, so it reaches past its own section into the months after.
  const spendByMonth = useMemo(
    () => new Map(computeMonthlySpend(filteredItems).map((m) => [m.month, m])),
    [filteredItems],
  );

  // Does this actually fit? Each month section is measured against that month's
  // allowance — income after fixed costs, the aporte, goal deposits and what's
  // already been spent — so a wishlist item is weighed against money that is
  // genuinely free rather than against the balance it might leave behind. The
  // buffer is whatever the user picked on the dashboard.
  const [margin] = useSafetyMargin();
  const allowanceMonths = useMemo(
    () => allowanceMonthsFor(Array.from(spendByMonth.keys()), toMonthString(new Date())),
    [spendByMonth],
  );
  const allowance = useAllowanceByMonths(allowanceMonths, margin);
  const allowanceByMonth = allowance.byMonth;

  // What each month has free, for the summary card at the top of the page.
  const available = useMemo(() => availableByMonth(allowanceByMonth), [allowanceByMonth]);
  const fits = useMemo(
    () => fitByMonth(monthSections, allowanceByMonth),
    [monthSections, allowanceByMonth],
  );

  const tabTotal = useMemo(() => sumPrices(filteredItems), [filteredItems]);
  // Bought items with a date join their purchase month in the tab's list; the
  // ones bought before the date was saved keep their own section below.
  const bought = useMemo(() => splitBought(orderedItems), [orderedItems]);
  const boughtInTab = useMemo(
    () => bought.dated.filter((i) => i.category === tab),
    [bought.dated, tab],
  );

  // Memoized so typing in search or opening a dialog doesn't re-render every row's actions.
  const { mutate: updateItem } = updateMutation;
  const rowActions = useMemo<WishlistActions>(
    () => ({
      onMarkPurchased: (target) => {
        updateItem(
          { id: target.id, data: { purchased: true } },
          {
            // Say it happened, offer the way back, and the step the app can't
            // take alone: the purchase is not an expense until it is recorded.
            // A scheduled item already has its expense: recording another one
            // would count the purchase twice.
            onSuccess: () =>
              toast.success(t("markedPurchased"), {
                action: target.transactionId
                  ? undefined
                  : {
                      label: t("recordExpense"),
                      onClick: () =>
                        openNewTransaction(
                          TransactionType.EXPENSE,
                          boughtExpensePrefill(target, new Date()),
                        ),
                    },
                cancel: {
                  label: t("undo"),
                  onClick: () => updateItem({ id: target.id, data: { purchased: false } }),
                },
              }),
          },
        );
      },
      onMarkNotPurchased: (target) => {
        updateItem({ id: target.id, data: { purchased: false } });
      },
      onSchedule: (target) => openDialog("schedule", target),
      onUnschedule: (target) => {
        updateItem({ id: target.id, data: { transactionId: null } });
      },
      onEdit: (target) => openDialog("edit", target),
      onDelete: (target) => openDialog("delete", target),
    }),
    [updateItem, openDialog, openNewTransaction, t],
  );
  const { shortCount, longCount } = countByTerm(orderedItems);

  // Purchase lists: the badge count on a list's entry, and whether any list can
  // still be planned (only then do the month headers offer "add a list here").
  const listCountById = useMemo(() => itemCountByListId(purchaseLists), [purchaseLists]);
  const canPlanList = plannableLists(purchaseLists).length > 0;
  const openPlanList = (month?: string) => dialog.open("planList", { month });
  const header = (
    <WishlistPageHeader
      onAdd={() => dialog.open("create")}
      onAddList={() => openPlanList()}
      canPlanList={canPlanList}
    />
  );
  const planListDialog = (
    <PlanPurchaseListDialog
      target={dialog.targetOf("planList")}
      onClose={dialog.onClose("planList")}
    />
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} description={t("description")} />
        <WishlistSkeleton />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        {header}
        <Alert variant="destructive">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {tc("failedToLoad", { feature: t("title").toLowerCase(), message: error.message })}
            </span>
            <Button onClick={() => void refetch()} variant="outline" size="sm">
              {tc("tryAgain")}
            </Button>
          </AlertDescription>
        </Alert>
        {planListDialog}
      </div>
    );
  }

  if (!items || items.length === 0) {
    return (
      <div className="space-y-6">
        {header}
        <EmptyState icon={ShoppingBag} title={t("noItems")} description={t("noItemsDescription")} />
        <WishlistFormDialog
          open={dialog.isOpen("create")}
          onOpenChange={dialog.onOpenChange("create")}
        />
        {planListDialog}
      </div>
    );
  }

  const termItems = orderedItems.filter((i) => i.category === tab);

  return (
    <div className="space-y-6">
      {header}

      {allowance.isError && (
        <Alert>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{t("allowanceError")}</span>
            <Button onClick={() => void allowance.refetch()} variant="outline" size="sm">
              {tc("tryAgain")}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <WishlistActionsProvider value={rowActions}>
        <Tabs value={tab} onValueChange={(v) => setTab(v as WishlistTerm)}>
          <TabsList aria-label={t("formTerm")}>
            <TabsTrigger value="SHORT_TERM">
              {t("shortTerm")} ({shortCount})
            </TabsTrigger>
            <TabsTrigger value="LONG_TERM">
              {t("longTerm")} ({longCount})
            </TabsTrigger>
          </TabsList>

          <TabsContent value={tab} className="mt-4 space-y-6">
            <WishlistMonthlySummary items={termItems} availableByMonth={available} />

            <Card className="overflow-hidden">
              <h2 className="sr-only">{t("itemsByMonth")}</h2>
              <CardContent className="p-0">
                {monthSections.length === 0 && boughtInTab.length === 0 ? (
                  <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                    {tab === "SHORT_TERM" ? t("termEmptyShort") : t("termEmptyLong")}
                  </p>
                ) : (
                  <WishlistMonthList
                    orderedItems={orderedItems}
                    sections={monthSections}
                    bought={boughtInTab}
                    fitByMonth={fits}
                    spendByMonth={spendByMonth}
                    fundNameById={fundNameById}
                    listCountById={listCountById}
                    total={tabTotal}
                    onAddListToMonth={canPlanList ? openPlanList : undefined}
                  />
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Bought items with no purchase date */}
        <WishlistPurchasedSection items={bought.undated} />
      </WishlistActionsProvider>

      <WishlistScheduleDialog
        open={!!scheduleItem}
        onOpenChange={dialog.onOpenChange("schedule")}
        item={scheduleItem}
      />

      <WishlistFormDialog
        open={dialog.isOpen("create") || !!editItem}
        onOpenChange={dialog.onOpenChange("create", "edit")}
        item={editItem}
      />

      <WishlistDeleteDialog target={dialog.targetOf("delete")} onClose={dialog.onClose("delete")} />

      {planListDialog}
    </div>
  );
}
