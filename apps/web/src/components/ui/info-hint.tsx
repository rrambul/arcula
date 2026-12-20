"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { IconInfoCircle as Info } from "@tabler/icons-react";
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface Props {
  /** Plain-language explanation shown on hover/tap and exposed to screen readers. */
  text: string;
  /**
   * The term being explained. Names the button "About {label}" so a screen
   * reader hears a short name and the explanation as its description, not the
   * whole paragraph as a button name.
   */
  label?: string;
  className?: string;
}

/**
 * Small "i" affordance that explains a domain term in plain language.
 * Opens on hover, focus, or tap, so it works on both desktop and touch.
 * The icon stays 16px, but a transparent pseudo-element makes the hit area
 * 28px, above WCAG 2.5.8's 24px minimum.
 */
export function InfoHint({ text, label, className }: Props) {
  const t = useTranslations("common");
  const descriptionId = useId();
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={label ? t("aboutTerm", { term: label }) : t("moreInfo")}
            aria-describedby={descriptionId}
            className={cn(
              "relative inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors before:absolute before:-inset-1.5 before:content-[''] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              className,
            )}
          >
            <Info aria-hidden className="h-3.5 w-3.5" />
            <span id={descriptionId} className="sr-only">
              {text}
            </span>
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs text-xs font-normal leading-relaxed">
          {text}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
