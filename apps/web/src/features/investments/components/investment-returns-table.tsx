"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import type { Investment } from "@arcula/shared-types";
import { SortableTableHeader } from "@/components/ui/sortable-table-header";
import { useTableSort } from "@/lib/use-table-sort";
import {
  RETURNS_DESC_FIRST,
  sortReturnsRows,
  toReturnsRow,
  type ReturnsSortKey,
} from "../lib/investments";
import type { InvestmentActionHandlers } from "./investment-actions-menu";
import { InvestmentReturnsRow } from "./investment-returns-row";

const COLUMNS: { key: ReturnsSortKey; labelKey: string; align: "left" | "right" }[] = [
  { key: "name", labelKey: "colAsset", align: "left" },
  { key: "invested", labelKey: "colInvested", align: "right" },
  { key: "current", labelKey: "colCurrent", align: "right" },
  { key: "return", labelKey: "colReturn", align: "right" },
  { key: "xirr", labelKey: "colXirr", align: "right" },
];

/**
 * Every position the list shows, one row each, with sortable columns and the
 * same actions as a card. The portfolio-level total (money-weighted XIRR,
 * % do CDI) lives in the portfolio card above, so it isn't duplicated here.
 * The return-over-time line vs. CDI/IPCA waits on value snapshots (roadmap 5.1).
 */
export function InvestmentReturnsTable({
  investments,
  actions,
}: {
  investments: Investment[];
  actions: InvestmentActionHandlers;
}) {
  const t = useTranslations("investments");
  const { sortKey, sortDir, toggle } = useTableSort<ReturnsSortKey>(
    "current",
    "desc",
    RETURNS_DESC_FIRST,
  );
  const rows = useMemo(
    () => sortReturnsRows(investments.map(toReturnsRow), sortKey, sortDir),
    [investments, sortKey, sortDir],
  );

  return (
    <div className="animate-fade-up rounded-lg border">
      <div className="border-b px-4 py-3">
        <h3 className="text-sm font-semibold">{t("returnsTableTitle")}</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/30 text-xs text-muted-foreground">
              {COLUMNS.map(({ key, labelKey, align }) => (
                <SortableTableHeader
                  key={key}
                  label={t(labelKey)}
                  align={align}
                  active={sortKey === key}
                  direction={sortDir}
                  sortLabel={t("sortByColumn", { column: t(labelKey) })}
                  onClick={() => toggle(key)}
                />
              ))}
              <th scope="col" className="px-3 py-2 text-right font-medium">
                {t("colTarget")}
              </th>
              <th scope="col" className="w-12 px-1 py-2">
                <span className="sr-only">{t("colActions")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <InvestmentReturnsRow key={row.investment.id} row={row} actions={actions} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
