"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  IconTrendingUp as TrendingUp,
  IconTrendingDown as TrendingDown,
  IconChartPie as PieChart,
  IconArrowRight as ArrowRight,
  IconRocket as Rocket,
  IconCircleCheckFilled,
} from "@tabler/icons-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  hasIncome: boolean;
  hasExpense: boolean;
  hasBudget: boolean;
}

/**
 * First-run guidance shown on the dashboard until the user has logged their
 * core data. Each step links to the relevant flow and checks itself off as
 * the underlying data appears, so the panel doubles as a live progress tracker.
 */
export function DashboardGettingStarted({ hasIncome, hasExpense, hasBudget }: Props) {
  const t = useTranslations("dashboard");

  const steps = [
    {
      key: "income",
      icon: TrendingUp,
      iconClass: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400",
      title: t("gsIncomeTitle"),
      description: t("gsIncomeDesc"),
      href: "/transactions?new=1&type=income",
      cta: t("gsAddIncome"),
      done: hasIncome,
    },
    {
      key: "expense",
      icon: TrendingDown,
      iconClass: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
      title: t("gsExpenseTitle"),
      description: t("gsExpenseDesc"),
      href: "/transactions?new=1",
      cta: t("gsAddExpense"),
      done: hasExpense,
    },
    {
      key: "budget",
      icon: PieChart,
      iconClass: "bg-primary/10 text-primary",
      title: t("gsBudgetTitle"),
      description: t("gsBudgetDesc"),
      href: "/budget-groups",
      cta: t("gsCreateBudget"),
      done: hasBudget,
    },
  ];

  const completed = steps.filter((s) => s.done).length;
  const firstPending = steps.findIndex((s) => !s.done);

  return (
    <Card className="animate-fade-up overflow-hidden border-primary/20 bg-gradient-to-br from-card to-primary/5">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Rocket className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <CardTitle className="text-base">{t("gsTitle")}</CardTitle>
              <CardDescription>{t("gsSubtitle")}</CardDescription>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-medium tabular-nums text-muted-foreground">
            {t("gsProgress", { completed, total: steps.length })}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {steps.map((step, i) => (
          <div
            key={step.key}
            className={cn(
              "flex items-center gap-3 rounded-lg border p-3 transition-colors",
              step.done ? "border-border/60 bg-muted/30" : "border-border",
            )}
          >
            <span
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                step.done
                  ? "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400"
                  : step.iconClass,
              )}
            >
              {step.done ? (
                <IconCircleCheckFilled className="h-5 w-5" />
              ) : (
                <step.icon className="h-5 w-5" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "text-sm font-semibold",
                  step.done && "text-muted-foreground line-through",
                )}
              >
                {step.title}
              </p>
              <p className="truncate text-xs text-muted-foreground">{step.description}</p>
            </div>
            {step.done ? (
              <span className="shrink-0 text-xs font-medium text-green-600 dark:text-green-400">
                {t("gsDone")}
              </span>
            ) : (
              <Button asChild size="sm" variant={i === firstPending ? "default" : "outline"}>
                <Link href={step.href}>
                  {step.cta}
                  <ArrowRight className="ml-1 h-3.5 w-3.5" />
                </Link>
              </Button>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
