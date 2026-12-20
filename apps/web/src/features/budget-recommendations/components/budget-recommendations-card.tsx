"use client";

import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconSparkles as Sparkles } from "@tabler/icons-react";
import { useSelectedMonth } from "@/lib/stores/month-store";
import { formatMonthInline } from "@/lib/month-label";
import { AiCardShell } from "@/components/ui/ai-card-shell";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useBudgetGroups,
  useBudgetGroupMonthlyTargets,
  useSetBudgetGroupMonthlyTarget,
  useUpdateBudgetGroup,
} from "@/features/budget-groups";
import { useBudgetRecommendations } from "../api/use-budget-recommendations";
import { recommendationState } from "../lib/recommendation-state";
import { BudgetRecommendationRow } from "./budget-recommendation-row";

export function BudgetRecommendationsCard() {
  const t = useTranslations("budgetRecommendations");
  const locale = useLocale();
  const month = useSelectedMonth();
  const monthName = formatMonthInline(month, locale, false);
  const { data, isFetching, isError, isUnavailable, hasResult, generate } =
    useBudgetRecommendations(month);
  const { data: groups } = useBudgetGroups();
  const { data: overrides } = useBudgetGroupMonthlyTargets(month);
  const updateGroup = useUpdateBudgetGroup();
  const setMonthTarget = useSetBudgetGroupMonthlyTarget();
  const pending = updateGroup.isPending || setMonthTarget.isPending;

  const overrideByGroup = new Map((overrides ?? []).map((o) => [o.budgetGroupId, o.amount]));
  // A suggestion for a budget deleted since is left out.
  const rows = (data?.recommendations ?? []).flatMap((rec) => {
    const group = groups?.find((g) => g.id === rec.budgetGroupId);
    return group
      ? [{ rec, state: recommendationState(rec, group, overrideByGroup.get(group.id)) }]
      : [];
  });
  const open = rows.filter((r) => r.state.status === "open");

  function applyAsDefault(id: string, amount: number, name: string) {
    updateGroup.mutate(
      { id, data: { monthlyTarget: amount } },
      { onSuccess: () => toast.success(t("applied", { name })) },
    );
  }

  function onlyThisMonth(id: string, amount: number, name: string) {
    setMonthTarget.mutate(
      { id, data: { month, amount } },
      { onSuccess: () => toast.success(t("appliedMonthToast", { name, month: monthName })) },
    );
  }

  async function applyAllToMonth() {
    try {
      await Promise.all(
        open.map(({ rec }) =>
          setMonthTarget.mutateAsync({
            id: rec.budgetGroupId,
            data: { month, amount: rec.recommendedTarget },
          }),
        ),
      );
      toast.success(t("appliedAll", { count: open.length, month: monthName }));
    } catch {
      // The global mutation handler already showed the error.
    }
  }

  return (
    <AiCardShell
      icon={Sparkles}
      titleAs="h2"
      title={t("title")}
      description={t("description")}
      isFetching={isFetching}
      isError={isError}
      isUnavailable={isUnavailable}
      hasResult={hasResult}
      generatedAt={data?.generatedAt}
      onGenerate={generate}
      regenerateLabel={t("regenerate")}
      skeleton={
        <>
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </>
      }
      errorText={t("error")}
      retryLabel={t("retry")}
      prompt={t("prompt")}
      ctaLabel={t("generate")}
      // Before the first suggestion the card is one row, not a block: the
      // budgets below are what the page is for.
      emptyClassName="py-0 sm:flex-row sm:justify-between sm:text-left"
    >
      {rows.length === 0 ? (
        <p className="py-2 text-center text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <div className="space-y-3">
          <ul className="space-y-3">
            {rows.map(({ rec, state }) => (
              <BudgetRecommendationRow
                key={rec.budgetGroupId}
                rec={rec}
                state={state}
                monthName={monthName}
                disabled={pending}
                onUseAsDefault={() =>
                  applyAsDefault(rec.budgetGroupId, rec.recommendedTarget, rec.name)
                }
                onOnlyThisMonth={() =>
                  onlyThisMonth(rec.budgetGroupId, rec.recommendedTarget, rec.name)
                }
              />
            ))}
          </ul>
          {open.length > 1 && (
            <div className="flex justify-end">
              <Button size="sm" disabled={pending} onClick={() => void applyAllToMonth()}>
                {t("applyAll", { month: monthName })}
              </Button>
            </div>
          )}
        </div>
      )}
    </AiCardShell>
  );
}
