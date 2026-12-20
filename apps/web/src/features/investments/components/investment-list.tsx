"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Investment } from "@arcula/shared-types";
import { marketValue, portfolioBreakdown } from "@arcula/shared-utils";
import { IconBriefcase as Briefcase, IconTrendingUp as TrendingUp } from "@tabler/icons-react";
import { useSelectedMonth } from "@/lib/stores/month-store";
import { useDialogState } from "@/lib/use-dialog-state";
import { SectionHeading } from "@/components/dashboard/section-heading";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadErrorAlert } from "@/components/ui/load-error-alert";
import { CardGridSkeleton } from "@/components/ui/page-skeleton";
import { useInvestments, useInvestmentSummary, useUpdateInvestment } from "../api/use-investments";
import { investedThrough } from "../lib/investments";
import { plannedInvestmentDefaults } from "../lib/investment-form";
import { computePortfolioReturn } from "../lib/returns";
import type { InvestmentActionHandlers } from "./investment-actions-menu";
import { InvestmentFormDialog } from "./investment-form-dialog";
import { MovementFormDialog } from "./movement-form-dialog";
import { UpdateValueDialog } from "./update-value-dialog";
import { InvestmentStatsSkeleton } from "./investment-stats";
import { InvestmentListHeader } from "./investment-list-header";
import { InvestmentMonthSection } from "./investment-month-section";
import { InvestmentPortfolioReturn } from "./investment-portfolio-return";
import { InvestmentPortfolioBreakdown } from "./investment-portfolio-breakdown";
import { InvestmentPositions } from "./investment-positions";
import { DeleteInvestmentDialog } from "./investment-delete-dialog";
import { DeleteMovementDialog, type MovementTarget } from "./investment-movement-delete-dialog";

/**
 * The investments page, in three sections: "This month" (the figures the
 * month selector scopes, with the selector in its heading), "Your portfolio
 * today" (value, return and mix, whatever the month) and "Positions".
 */
export function InvestmentList() {
  const t = useTranslations("investments");
  const month = useSelectedMonth();
  const { data: investments, isLoading, error, refetch } = useInvestments();
  const summaryQuery = useInvestmentSummary(month);
  const summary = summaryQuery.data ?? undefined;
  const updateMutation = useUpdateInvestment();
  const dialog = useDialogState<{
    create: undefined;
    createPlanned: undefined;
    edit: Investment;
    delete: Investment;
    addMovement: Investment;
    editMovement: MovementTarget;
    deleteMovement: MovementTarget;
    updateValue: Investment;
  }>();
  const editInvestment = dialog.targetOf("edit");
  const movementTarget = dialog.targetOf("addMovement");
  const editMovement = dialog.targetOf("editMovement");
  const updateValueTarget = dialog.targetOf("updateValue");

  const totalInvested = useMemo(
    () => investedThrough(investments ?? [], month),
    [investments, month],
  );
  // Portfolio-level realized return (mark-to-market), summed client-side from
  // the positions already loaded. Shares computePortfolioReturn with the
  // returns table so the two can't drift.
  const portfolio = useMemo(() => computePortfolioReturn(investments ?? []), [investments]);
  const slices = useMemo(() => portfolioBreakdown(investments ?? []), [investments]);
  const plannedDefaults = useMemo(() => plannedInvestmentDefaults(month), [month]);

  // Only the position being switched waits for its request; the others stay usable.
  const pendingToggleId = updateMutation.isPending ? updateMutation.variables.id : null;

  function handleTogglePlanned(investment: Investment) {
    const isPlanned = !investment.isPlanned;
    updateMutation.mutate(
      { id: investment.id, data: { isPlanned } },
      {
        onSuccess: () =>
          toast.success(isPlanned ? t("investmentMarkedPlanned") : t("investmentConfirmed")),
      },
    );
  }

  const actions: InvestmentActionHandlers = {
    onUpdateValue: (target) => dialog.open("updateValue", target),
    onAddMovement: (target) => dialog.open("addMovement", target),
    onEdit: (target) => dialog.open("edit", target),
    onDelete: (target) => dialog.open("delete", target),
    onTogglePlanned: handleTogglePlanned,
    pendingToggleId,
  };

  const isEmpty = !isLoading && !error && (investments?.length ?? 0) === 0;
  const openCreate = () => dialog.open("create");

  function renderBody() {
    if (isLoading) {
      return (
        <>
          <InvestmentStatsSkeleton />
          <CardGridSkeleton count={3} />
        </>
      );
    }
    if (error || !investments) {
      return (
        <LoadErrorAlert message={t("loadError")} onRetry={() => void refetch()} error={error} />
      );
    }
    if (investments.length === 0) {
      return (
        <EmptyState
          icon={TrendingUp}
          title={t("noInvestments")}
          description={t("manualTrackerHint")}
          tips={[t("emptyTipMark"), t("emptyTipPlanned"), t("emptyTipMovements")]}
          actionLabel={t("addInvestment")}
          actionVariant="default"
          onAction={openCreate}
        />
      );
    }
    return (
      <>
        <InvestmentMonthSection
          month={month}
          summary={summary}
          totalInvested={totalInvested}
          isLoading={summaryQuery.isLoading}
          error={summaryQuery.error}
          isPlaceholderData={summaryQuery.isPlaceholderData}
          onRetry={() => void summaryQuery.refetch()}
        />

        {(portfolio.hasMarked || slices.length > 0) && (
          <section className="space-y-4">
            <SectionHeading
              icon={Briefcase}
              title={t("sectionPortfolio")}
              description={t("sectionPortfolioDesc")}
            />
            {/* Hidden until a position is marked: before that there is no return to show. */}
            {portfolio.hasMarked && (
              <InvestmentPortfolioReturn portfolio={portfolio} summary={summary} />
            )}
            {slices.length > 0 && <InvestmentPortfolioBreakdown slices={slices} />}
          </section>
        )}

        <InvestmentPositions
          investments={investments}
          month={month}
          actions={actions}
          onEditMovement={(parent, movement) => dialog.open("editMovement", { parent, movement })}
          onDeleteMovement={(parent, movement) =>
            dialog.open("deleteMovement", { parent, movement })
          }
          onCreate={openCreate}
          onCreatePlanned={() => dialog.open("createPlanned")}
        />
      </>
    );
  }

  return (
    <div className="space-y-8">
      <InvestmentListHeader onCreate={openCreate} hideCreate={isEmpty} />

      {renderBody()}

      <InvestmentFormDialog
        open={dialog.isOpen("create") || dialog.isOpen("createPlanned")}
        onOpenChange={dialog.onOpenChange("create", "createPlanned")}
        defaults={dialog.isOpen("createPlanned") ? plannedDefaults : undefined}
      />

      <InvestmentFormDialog
        open={!!editInvestment}
        onOpenChange={dialog.onOpenChange("edit")}
        investment={editInvestment ?? undefined}
      />

      <MovementFormDialog
        open={!!movementTarget}
        onOpenChange={dialog.onOpenChange("addMovement")}
        investmentId={movementTarget?.id ?? ""}
        investmentName={movementTarget?.name ?? ""}
        currentTotal={movementTarget ? marketValue(movementTarget) : 0}
        valueMarked={movementTarget?.currentValue != null}
      />

      <MovementFormDialog
        open={!!editMovement}
        onOpenChange={dialog.onOpenChange("editMovement")}
        investmentId={editMovement?.parent.id ?? ""}
        investmentName={editMovement?.parent.name ?? ""}
        currentTotal={editMovement ? marketValue(editMovement.parent) : 0}
        movement={editMovement?.movement}
      />

      {updateValueTarget && (
        <UpdateValueDialog
          open={!!updateValueTarget}
          onOpenChange={dialog.onOpenChange("updateValue")}
          investment={updateValueTarget}
        />
      )}

      <DeleteInvestmentDialog
        investment={dialog.targetOf("delete")}
        onClose={dialog.onClose("delete")}
      />

      <DeleteMovementDialog
        target={dialog.targetOf("deleteMovement")}
        onClose={dialog.onClose("deleteMovement")}
      />
    </div>
  );
}
