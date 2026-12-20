"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { IconCircleCheckFilled } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { GUIDES } from "@/features/guides";
import { useSeenGuides } from "@/features/guides/use-seen-guides";

/**
 * The Learn hub: every feature guide as a scannable card. Each card links to
 * the feature's own page with `?guide=<key>`, so the global GuideDeepLink opens
 * the guide in context (on the page it documents). Grouped by area to match how
 * the sidebar organizes the app. Every guide key is also the page's `nav.*`
 * label key, so a card is titled exactly as the sidebar names the page.
 */
const GROUPS: { labelKey: string; keys: string[] }[] = [
  { labelKey: "groupOverview", keys: ["dashboard", "assistant", "review", "projection"] },
  {
    labelKey: "groupMoney",
    keys: ["transactions", "import", "creditCards", "installments"],
  },
  {
    labelKey: "groupPlan",
    keys: ["budgets", "funds", "investments", "wishlist", "purchaseLists"],
  },
  { labelKey: "groupSetup", keys: ["categories", "settings"] },
];

export default function LearnPage() {
  const t = useTranslations("learn");
  const tNav = useTranslations("nav");
  const locale = useLocale();
  const isPt = locale.startsWith("pt");
  const { hasSeen } = useSeenGuides();
  // Derived from the registry so it stays correct if a guide is added/removed.
  // useSeenGuides starts empty and resolves after mount, so this is false on the
  // server and first client render — the banner is additive, no hydration flash.
  const allExplored = Object.keys(GUIDES).every((key) => hasSeen(key));

  return (
    <div className="space-y-8">
      <PageHeader title={t("title")} description={t("description")} />

      {allExplored && (
        <div className="flex items-start gap-3 rounded-lg border border-primary/20 bg-primary/5 p-4">
          <IconCircleCheckFilled className="mt-0.5 size-5 shrink-0 text-primary" />
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-foreground">{t("allExploredTitle")}</p>
            <p className="text-sm text-muted-foreground">{t("allExploredBody")}</p>
          </div>
        </div>
      )}

      {GROUPS.map((group) => {
        const entries = group.keys
          .map((key) => ({ key, entry: GUIDES[key] }))
          .filter((e): e is { key: string; entry: (typeof GUIDES)[string] } => Boolean(e.entry));
        if (entries.length === 0) return null;

        return (
          <section key={group.labelKey} className="space-y-3">
            <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {tNav(group.labelKey)}
            </h2>
            <div className="motion-stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {entries.map(({ key, entry }) => {
                const c = isPt ? entry.pt : entry.en;
                const Icon = entry.icon;
                return (
                  <Link
                    key={key}
                    href={`${entry.route}?guide=${key}`}
                    className="group rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Card className="h-full p-4 transition-colors hover:border-primary/40 hover:bg-accent/40 hover:shadow-md motion-safe:transition-all motion-safe:hover:-translate-y-0.5">
                      <h3 className="flex items-center gap-2 font-medium leading-tight text-foreground">
                        <Icon className="size-5 shrink-0 text-primary" />
                        {tNav(key)}
                        {hasSeen(key) && (
                          <IconCircleCheckFilled
                            role="img"
                            aria-label={t("seen")}
                            className="size-4 shrink-0 text-primary"
                          />
                        )}
                      </h3>
                      <p className="mt-1.5 text-sm leading-snug text-muted-foreground">
                        {c.summary}
                      </p>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
