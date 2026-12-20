"use client";

import { useState, useMemo } from "react";
import { toast } from "sonner";
import { useFunds, useUpdateFund, useBatchUpdateContributions } from "../api/use-funds";
import { useInstallmentPurchases } from "@/features/installments/api/use-installments";
import {
  changedAmountItems,
  getFundBalance,
  sortFunds,
  summarizeFunds,
  type ContributionTarget,
  type FundSection,
} from "../lib/funds";
import { useAmountEdits } from "../use-amount-edits";
import { FundFormDialog } from "./fund-form-dialog";
import { ContributionFormDialog } from "./contribution-form-dialog";
import { FundCard } from "./fund-card";
import { FundListHeader } from "./fund-list-header";
import { FundSummaryStrip } from "./fund-summary-strip";
import { DeleteContributionDialog, DeleteFundDialog } from "./fund-delete-dialogs";
import type { Fund, FundContribution } from "@arcula/shared-types";
import { useLocale, useTranslations } from "next-intl";
import { IconWallet as Wallet } from "@tabler/icons-react";
import { EmptyState } from "@/components/ui/empty-state";
import { CardGridSkeleton } from "@/components/ui/page-skeleton";
import { LoadErrorAlert } from "@/components/ui/load-error-alert";
import { useDialogState } from "@/lib/use-dialog-state";

const NO_OPEN_SECTIONS: Record<FundSection, string | null> = {
  history: null,
  installments: null,
  spending: null,
};

export function FundList() {
  const t = useTranslations("funds");
  const locale = useLocale();
  const { data: funds, isLoading, error, refetch } = useFunds();
  const { data: installments } = useInstallmentPurchases();
  const updateMutation = useUpdateFund();
  const batchUpdateMutation = useBatchUpdateContributions();
  const dialog = useDialogState<{
    create: undefined;
    edit: Fund;
    delete: Fund;
    addContribution: Fund;
    editContribution: ContributionTarget;
    deleteContribution: ContributionTarget;
  }>();
  const editFund = dialog.targetOf("edit");
  const contributionFund = dialog.targetOf("addContribution");
  const editContribution = dialog.targetOf("editContribution");
  // One open section per kind: a goal's history, its installments and its
  // spending open independently.
  const [openSections, setOpenSections] = useState(NO_OPEN_SECTIONS);
  const amountEdits = useAmountEdits();

  const sortedFunds = useMemo(() => sortFunds(funds ?? []), [funds]);
  const summary = useMemo(() => summarizeFunds(funds ?? []), [funds]);
  // Only the row being switched waits for its request; the others stay usable.
  const pendingToggleId = updateMutation.isPending ? updateMutation.variables.id : null;

  function toggleSection(section: FundSection, fundId: string) {
    setOpenSections((prev) => ({ ...prev, [section]: prev[section] === fundId ? null : fundId }));
  }

  function handleTogglePlanned(contribution: FundContribution) {
    const isPlanned = !contribution.isPlanned;
    updateMutation.mutate(
      { id: contribution.id, data: { isPlanned } },
      {
        onSuccess: () =>
          toast.success(isPlanned ? t("contributionMarkedPlanned") : t("contributionConfirmed")),
      },
    );
  }

  function startEditingAmounts(fund: Fund) {
    setOpenSections((prev) => ({ ...prev, history: fund.id }));
    amountEdits.start(fund);
  }

  async function handleSaveAmounts(contributions: FundContribution[]) {
    const items = changedAmountItems(contributions, amountEdits.edits, locale);
    if (items.length === 0) return;
    try {
      await batchUpdateMutation.mutateAsync(items);
    } catch {
      // The global mutation handler already showed the error.
      return;
    }
    toast.success(t("contributionUpdated"));
    amountEdits.cancel();
  }

  const isEmpty = !isLoading && !error && sortedFunds.length === 0;

  function renderBody() {
    if (isLoading) return <CardGridSkeleton count={3} />;
    if (error) {
      return (
        <LoadErrorAlert message={t("loadError")} onRetry={() => void refetch()} error={error} />
      );
    }
    if (sortedFunds.length === 0) {
      return (
        <EmptyState
          icon={Wallet}
          title={t("noFunds")}
          description={t("noFundsDescription")}
          tips={[t("emptyTipLedger"), t("emptyTipTarget")]}
          actionLabel={t("createFirstFund")}
          onAction={() => dialog.open("create")}
        />
      );
    }
    return (
      <>
        <FundSummaryStrip summary={summary} />
        <section className="space-y-3">
          <h2 className="sr-only">{t("yourGoals")}</h2>
          <div className="motion-stagger grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {sortedFunds.map((fund) => (
              <FundCard
                key={fund.id}
                fund={fund}
                linkedInstallments={installments?.filter((i) => i.fundId === fund.id) ?? []}
                isSectionOpen={(section) => openSections[section] === fund.id}
                onToggleSection={(section) => toggleSection(section, fund.id)}
                onEdit={() => dialog.open("edit", fund)}
                onDelete={() => dialog.open("delete", fund)}
                onAddContribution={() => dialog.open("addContribution", fund)}
                contributionActions={{
                  amountEdits: amountEdits.editsFor(fund.id),
                  onStartEditingAmounts: () => startEditingAmounts(fund),
                  onChangeAmount: amountEdits.change,
                  onCancelEditingAmounts: amountEdits.cancel,
                  onSaveAmounts: () => void handleSaveAmounts(fund.contributions ?? []),
                  isSavingAmounts: batchUpdateMutation.isPending,
                  pendingToggleId,
                  onTogglePlanned: handleTogglePlanned,
                  onEditContribution: (contribution) =>
                    dialog.open("editContribution", { parent: fund, contribution }),
                  onDeleteContribution: (contribution) =>
                    dialog.open("deleteContribution", { parent: fund, contribution }),
                }}
              />
            ))}
          </div>
        </section>
      </>
    );
  }

  return (
    <div className="space-y-6">
      <FundListHeader onCreate={() => dialog.open("create")} hideCreate={isEmpty} />
      {renderBody()}

      <FundFormDialog
        open={dialog.isOpen("create") || !!editFund}
        onOpenChange={dialog.onOpenChange("create", "edit")}
        fund={editFund ?? undefined}
      />

      {contributionFund && (
        <ContributionFormDialog
          open={!!contributionFund}
          onOpenChange={dialog.onOpenChange("addContribution")}
          fundId={contributionFund.id}
          fundName={contributionFund.name}
          currentAvailable={getFundBalance(contributionFund).available}
        />
      )}

      {editContribution && (
        <ContributionFormDialog
          open={!!editContribution}
          onOpenChange={dialog.onOpenChange("editContribution")}
          fundId={editContribution.parent.id}
          fundName={editContribution.parent.name}
          currentAvailable={getFundBalance(editContribution.parent).available}
          contribution={editContribution.contribution}
        />
      )}

      <DeleteFundDialog target={dialog.targetOf("delete")} onClose={dialog.onClose("delete")} />

      <DeleteContributionDialog
        target={dialog.targetOf("deleteContribution")}
        onClose={dialog.onClose("deleteContribution")}
      />
    </div>
  );
}
