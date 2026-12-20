"use client";

import { useTranslations } from "next-intl";
import { IconCheck } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

const STEPS = ["stepChoose", "stepReview", "stepImport"] as const;

/**
 * The three steps of an import, numbered because the order matters: what to
 * do now is highlighted, what is done is checked.
 */
export function ImportSteps({ current }: { current: 0 | 1 | 2 }) {
  const t = useTranslations("import");
  return (
    <ol
      aria-label={t("stepsLabel")}
      className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm sm:gap-x-6"
    >
      {STEPS.map((key, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li
            key={key}
            aria-current={active ? "step" : undefined}
            className={cn(
              "flex items-center gap-2",
              active ? "font-medium text-foreground" : "text-muted-foreground",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                active && "bg-primary text-primary-foreground",
                done && "bg-primary/10 text-primary",
                !active && !done && "border border-border",
              )}
            >
              {done ? <IconCheck className="size-3.5" stroke={2.5} /> : index + 1}
            </span>
            {/* On a phone only the current step is named: three labels do not fit one line. */}
            <span className={active ? undefined : "sr-only sm:not-sr-only"}>{t(key)}</span>
          </li>
        );
      })}
    </ol>
  );
}
