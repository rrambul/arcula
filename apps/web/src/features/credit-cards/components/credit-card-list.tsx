"use client";

import { useMemo, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { CreditCard } from "@arcula/shared-types";
import { useCreditCards, useCreditCardStatements } from "../api/use-credit-cards";
import { CreditCardFormDialog } from "./credit-card-form-dialog";
import { CreditCardDeleteDialog } from "./credit-card-delete-dialog";
import { CreditCardTile } from "./credit-card-tile";
import { CreditCardStatementPanel } from "./credit-card-statement-panel";
import { Button } from "@/components/ui/button";
import { IconPlus as Plus, IconCreditCard as CreditCardIcon } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { MonthSelector } from "@/components/ui/month-selector";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadErrorAlert } from "@/components/ui/load-error-alert";
import { CardGridSkeleton } from "@/components/ui/page-skeleton";
import { useDialogState } from "@/lib/use-dialog-state";
import { useSelectedMonth } from "@/lib/stores/month-store";

/**
 * The credit cards page: one tile per card, each followed by its statement for
 * the selected month and its used limit, then whatever the page puts under it
 * (`renderCardDetails`: the card's installment purchases). The header stays the
 * same while loading, failed or listing.
 */
export function CreditCardList({
  renderCardDetails,
}: {
  renderCardDetails?: (card: CreditCard) => ReactNode;
}) {
  const t = useTranslations("creditCards");
  const { data: cards, isLoading, error, refetch } = useCreditCards();
  const month = useSelectedMonth();
  const statements = useCreditCardStatements(month);
  const statementByCard = useMemo(
    () => new Map((statements.data ?? []).map((s) => [s.creditCardId, s])),
    [statements.data],
  );
  const dialog = useDialogState<{ create: undefined; edit: CreditCard; delete: CreditCard }>();
  const editCard = dialog.targetOf("edit");
  const isEmpty = !isLoading && !error && (!cards || cards.length === 0);

  function renderBody() {
    if (isLoading) return <CardGridSkeleton count={3} />;
    if (error) {
      return (
        <LoadErrorAlert message={t("loadError")} onRetry={() => void refetch()} error={error} />
      );
    }
    if (!cards || cards.length === 0) {
      return (
        <EmptyState
          icon={CreditCardIcon}
          title={t("noCards")}
          description={t("noCardsDescription")}
          actionLabel={t("addFirstCard")}
          actionVariant="default"
          onAction={() => dialog.open("create")}
        />
      );
    }
    return (
      <section>
        <h2 className="sr-only">{t("yourCards")}</h2>
        <div className="motion-stagger grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => (
            <article key={card.id} aria-label={card.name} className="space-y-3">
              <CreditCardTile
                card={card}
                onEdit={(target) => dialog.open("edit", target)}
                onDelete={(target) => dialog.open("delete", target)}
              />
              <CreditCardStatementPanel
                card={card}
                statement={statementByCard.get(card.id)}
                isLoading={statements.isLoading}
                isError={statements.isError}
              />
              {renderCardDetails?.(card)}
            </article>
          ))}
        </div>
      </section>
    );
  }

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        hint={t("pageHint")}
        guide="creditCards"
        className="flex-row flex-wrap items-center justify-between gap-x-4 gap-y-2"
        descriptionClassName="hidden sm:block"
      >
        {/* The statements shown are the ones closing in this month. */}
        {!isEmpty && <MonthSelector />}
        {/* With no cards yet the empty state holds the one "add" button. */}
        {!isEmpty && (
          <Button onClick={() => dialog.open("create")} size="sm" className="h-9 px-3">
            <Plus aria-hidden className="h-4 w-4 sm:mr-2" />
            <span className="sr-only sm:not-sr-only">{t("addCard")}</span>
          </Button>
        )}
      </PageHeader>

      {renderBody()}

      <CreditCardFormDialog
        open={dialog.isOpen("create")}
        onOpenChange={dialog.onOpenChange("create")}
      />

      <CreditCardFormDialog
        open={!!editCard}
        onOpenChange={dialog.onOpenChange("edit")}
        card={editCard ?? undefined}
      />

      <CreditCardDeleteDialog
        target={dialog.targetOf("delete")}
        onClose={dialog.onClose("delete")}
      />
    </>
  );
}
