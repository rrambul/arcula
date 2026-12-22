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
 * It takes a 16px slot in the layout (the outer span, which also takes
 * `className`), but the button itself is a 24px box centred on it, WCAG
 * 2.5.8's minimum, and 44px under a coarse pointer (touch). Absolutely placed,
 * so the bigger target moves nothing around it.
 */
export function InfoHint({ text, label, className }: Props) {
  const t = useTranslations("common");
  const descriptionId = useId();
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <span className={cn("relative inline-flex h-4 w-4 shrink-0", className)}>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label={label ? t("aboutTerm", { term: label }) : t("moreInfo")}
              aria-describedby={descriptionId}
              className="absolute left-1/2 top-1/2 inline-flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
            >
              <Info aria-hidden className="h-3.5 w-3.5" />
              <span id={descriptionId} className="sr-only">
                {text}
              </span>
            </button>
          </TooltipTrigger>
        </span>
        <TooltipContent className="max-w-xs text-xs font-normal leading-relaxed">
          {text}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
