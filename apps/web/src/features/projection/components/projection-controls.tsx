"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { IconChevronDown as ChevronDown } from "@tabler/icons-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/components/ui/money-input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { formatMoneyInput, parseMoneyInput } from "@/lib/money-input";
import {
  PROJECTION_HORIZONS,
  useProjectionContingency,
  useProjectionHorizon,
  useProjectionInitialAmount,
  type ProjectionHorizon,
} from "../lib/use-projection-settings";

/**
 * The projection's inputs: how far ahead, what to start from, and how much
 * of each month's income to hold back. All three are remembered per browser.
 * There is no shortcut to start from what the goals hold: the goals' total
 * already takes that money off (target minus balance), so counting it again as
 * the starting amount would count it twice.
 */
export function ProjectionControls() {
  const t = useTranslations("projection");
  const locale = useLocale();
  const [horizon, setHorizon] = useProjectionHorizon();
  const [contingencyPct, setContingencyPct] = useProjectionContingency();
  const [initialAmount, setInitialAmount] = useProjectionInitialAmount();
  // What the user is typing ("1.000", or nothing yet); null shows the stored amount.
  const [initialText, setInitialText] = useState<string | null>(null);

  const shownInitial =
    initialText ?? (initialAmount > 0 ? formatMoneyInput(initialAmount, locale) : "");

  return (
    <Card>
      <CardContent className="space-y-4 p-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:gap-x-8">
          <div className="space-y-1.5 sm:w-64">
            <p className="text-sm text-muted-foreground" aria-hidden>
              {t("horizon")}
            </p>
            <SegmentedControl<`${ProjectionHorizon}`>
              label={t("horizon")}
              options={PROJECTION_HORIZONS.map((h) => ({ value: `${h}`, label: `${h}` }))}
              value={`${horizon}`}
              onChange={(value) => setHorizon(Number(value) as ProjectionHorizon)}
            />
          </div>

          <div className="space-y-1.5 sm:w-64">
            <Label htmlFor="initial-amount" className="text-sm font-normal text-muted-foreground">
              {t("initialAmount")}
            </Label>
            <MoneyInput
              id="initial-amount"
              value={shownInitial}
              placeholder="0,00"
              onChange={(e) => {
                setInitialText(e.target.value);
                const value = parseMoneyInput(e.target.value, locale);
                setInitialAmount(Number.isFinite(value) && value > 0 ? value : 0);
              }}
              onBlur={() => setInitialText(null)}
              className="text-right"
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="contingency"
              className="block whitespace-nowrap text-sm font-normal text-muted-foreground"
            >
              {t("contingency")}
            </Label>
            <div className="flex items-center gap-1.5">
              <Input
                id="contingency"
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                step={1}
                value={contingencyPct}
                onChange={(e) =>
                  setContingencyPct(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
                }
                className="w-20 text-right tabular-nums"
              />
              <span className="whitespace-nowrap text-sm text-muted-foreground">
                {t("contingencySuffix")}
              </span>
            </div>
          </div>
        </div>

        {/* How the numbers are made sits with the inputs that drive them. */}
        <details className="group text-sm">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
            {t("howItWorks")}
          </summary>
          <p className="mt-2 max-w-prose text-pretty text-muted-foreground">{t("assumptions")}</p>
        </details>
      </CardContent>
    </Card>
  );
}
