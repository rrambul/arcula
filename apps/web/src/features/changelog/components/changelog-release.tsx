"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import {
  IconCirclePlus as PlusCircle,
  IconArrowUp as ArrowUp,
  IconTool as Wrench,
} from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ChangelogChangeType, ChangelogEntry } from "../changelog-data";
import { groupItemsByType, releaseDate } from "../lib/changelog-groups";

const TYPE_META: Record<
  ChangelogChangeType,
  { icon: typeof PlusCircle; tone: string; labelKey: string }
> = {
  added: {
    icon: PlusCircle,
    tone: "text-emerald-700 dark:text-emerald-400",
    labelKey: "typeAdded",
  },
  improved: { icon: ArrowUp, tone: "text-primary", labelKey: "typeImproved" },
  fixed: { icon: Wrench, tone: "text-amber-700 dark:text-amber-400", labelKey: "typeFixed" },
};

/**
 * One release: its date leads (what a reader looks for), the version follows
 * small, and the changes sit under one heading per type, so every line of text
 * starts at the same edge.
 */
export function ChangelogRelease({
  entry,
  isCurrent,
}: {
  entry: ChangelogEntry;
  isCurrent: boolean;
}) {
  const t = useTranslations("changelog");
  const format = useFormatter();
  const isPt = useLocale().startsWith("pt");
  const titleId = `release-${entry.version}`;

  return (
    <article aria-labelledby={titleId} className="rounded-xl border border-border bg-card p-5">
      <header className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <h3 id={titleId} className="font-display text-base font-semibold tracking-tight">
          {format.dateTime(releaseDate(entry.date), {
            day: "numeric",
            month: "long",
            timeZone: "UTC",
          })}
        </h3>
        <span className="text-xs tabular-nums text-muted-foreground">v{entry.version}</span>
        {isCurrent && <Badge variant="success">{t("current")}</Badge>}
      </header>
      <div className="mt-3 space-y-3">
        {groupItemsByType(entry.items).map(({ type, items }) => {
          const meta = TYPE_META[type];
          const Icon = meta.icon;
          return (
            <div key={type}>
              <h4 className={cn("flex items-center gap-1.5 text-xs font-semibold", meta.tone)}>
                <Icon aria-hidden className="size-4" />
                {t(meta.labelKey)}
              </h4>
              <ul className="mt-1.5 list-disc space-y-1.5 pl-5 text-sm leading-relaxed marker:text-muted-foreground">
                {items.map((item, i) => (
                  <li key={i}>{isPt ? item.pt : item.en}</li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </article>
  );
}
