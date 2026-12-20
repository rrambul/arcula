"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Investment, InvestmentMovement } from "@arcula/shared-types";
import { InvestmentType } from "@arcula/shared-types";
import { IconLayoutList as LayoutList } from "@tabler/icons-react";
import { SectionHeading } from "@/components/dashboard/section-heading";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePatchState } from "@/lib/use-patch-state";
import {
  investmentsForTab,
  isPlannedInMonth,
  presentInvestmentTypes,
  sortInvestments,
  type SortKey,
} from "../lib/investments";
import { formatMonthName } from "../lib/format";
import type { InvestmentActionHandlers } from "./investment-actions-menu";
import { InvestmentCard } from "./investment-card";
import { InvestmentEmptyState } from "./investment-empty-state";
import { InvestmentListControls, type InvestmentView } from "./investment-list-controls";
import { InvestmentReturnsTable } from "./investment-returns-table";

/**
 * The positions, as cards or a table, under all / active / planned tabs. The
 * planned tab shows the selected month only, so its label names the month:
 * "All (7)" counts planned positions of every month and would not add up.
 */
export function InvestmentPositions({
  investments,
  month,
  actions,
  onEditMovement,
  onDeleteMovement,
  onCreate,
  onCreatePlanned,
}: {
  investments: Investment[];
  month: string;
  actions: InvestmentActionHandlers;
  onEditMovement: (parent: Investment, movement: InvestmentMovement) => void;
  onDeleteMovement: (parent: Investment, movement: InvestmentMovement) => void;
  onCreate: () => void;
  onCreatePlanned: () => void;
}) {
  const t = useTranslations("investments");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [{ tab, view, sort, typeFilter }, patchList] = usePatchState<{
    tab: string;
    view: InvestmentView;
    sort: SortKey;
    typeFilter: InvestmentType | "all";
  }>({ tab: "all", view: "cards", sort: "value", typeFilter: "all" });

  const filtered = useMemo(() => {
    let list = investmentsForTab(investments, tab, month);
    if (typeFilter !== "all") {
      list = list.filter((i) => i.type === typeFilter);
    }
    return sortInvestments(list, sort);
  }, [investments, tab, month, typeFilter, sort]);

  // Investment types actually present in the data — drives the filter's options.
  const availableTypes = useMemo(() => presentInvestmentTypes(investments), [investments]);
  const activeCount = investments.filter((i) => !i.isPlanned).length;
  const plannedCount = investments.filter((i) => isPlannedInMonth(i, month)).length;

  return (
    <section className="space-y-4">
      <SectionHeading icon={LayoutList} title={t("sectionPositions")} />
      <Tabs value={tab} onValueChange={(next) => patchList({ tab: next })}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="max-w-full overflow-x-auto">
            <TabsTrigger value="all">
              {tc("all")} ({investments.length})
            </TabsTrigger>
            <TabsTrigger value="active">
              {tc("active")} ({activeCount})
            </TabsTrigger>
            <TabsTrigger value="planned">
              {t("plannedInMonthTab", {
                month: formatMonthName(month, locale),
                count: plannedCount,
              })}
            </TabsTrigger>
          </TabsList>

          <InvestmentListControls
            availableTypes={availableTypes}
            typeFilter={typeFilter}
            onTypeFilterChange={(next) => patchList({ typeFilter: next })}
            sort={sort}
            onSortChange={(next) => patchList({ sort: next })}
            view={view}
            onViewChange={(next) => patchList({ view: next })}
          />
        </div>

        <TabsContent value={tab}>
          {filtered.length === 0 ? (
            <InvestmentEmptyState
              tab={tab}
              month={month}
              onCreateClick={onCreate}
              onCreatePlannedClick={onCreatePlanned}
            />
          ) : view === "table" ? (
            <InvestmentReturnsTable investments={filtered} actions={actions} />
          ) : (
            // items-start: a short card keeps its height instead of stretching
            // to the tallest one in its row.
            <div className="motion-stagger grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((inv) => (
                <InvestmentCard
                  key={inv.id}
                  investment={inv}
                  actions={actions}
                  onEditMovement={(mv) => onEditMovement(inv, mv)}
                  onDeleteMovement={(mv) => onDeleteMovement(inv, mv)}
                />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </section>
  );
}
