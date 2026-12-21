"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { IconX } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import type { TourStep } from "./tour-content";
import { CARD_WIDTH, spotlightRect, tourCardStyle } from "./tour-position";
import { useTourAnchor } from "./use-tour-anchor";
import { useTourKeyboard } from "./use-tour-keyboard";

interface TourOverlayProps {
  steps: TourStep[];
  stepIndex: number;
  onNext: () => void;
  onBack: () => void;
  onEnd: () => void;
}

export function TourOverlay({ steps, stepIndex, onNext, onBack, onEnd }: TourOverlayProps) {
  const t = useTranslations("guides");
  const isMobile = useIsMobile();
  const cardRef = useRef<HTMLDivElement>(null);

  const step = steps[stepIndex];
  const total = steps.length;
  const isLast = stepIndex >= total - 1;
  const isFirst = stepIndex <= 0;

  const anchorRect = useTourAnchor(step?.anchor, stepIndex);
  const [cardSize, setCardSize] = useState<{ width: number; height: number }>({
    width: CARD_WIDTH,
    height: 0,
  });

  // Track the card's own size so we can clamp it within the viewport.
  useLayoutEffect(() => {
    if (cardRef.current) {
      const r = cardRef.current.getBoundingClientRect();
      setCardSize({ width: r.width, height: r.height });
    }
  }, [stepIndex, anchorRect, isMobile]);

  useTourKeyboard(cardRef, stepIndex, onNext, onBack, onEnd);

  if (typeof document === "undefined" || !step) return null;

  const titleId = "tour-step-title";
  const placement = step.placement ?? "auto";

  // ---- Compute card position ----
  const cardStyle = tourCardStyle({
    isMobile,
    anchorRect,
    cardSize,
    placement,
    viewport: { width: window.innerWidth, height: window.innerHeight },
  });
  const spotlight = spotlightRect(anchorRect);

  return createPortal(
    <div className="fixed inset-0 z-[200]" data-testid="tour-overlay">
      {/* Backdrop. When a spotlight exists, a giant box-shadow dims everything
          except the cut-out rect; otherwise a plain dimmed sheet. */}
      {spotlight ? (
        <div
          className="pointer-events-none fixed rounded-lg motion-safe:transition-all motion-safe:duration-200"
          style={{
            top: spotlight.top,
            left: spotlight.left,
            width: spotlight.width,
            height: spotlight.height,
            boxShadow: "0 0 0 9999px rgba(0,0,0,0.6)",
          }}
          aria-hidden="true"
        />
      ) : (
        <div className="fixed inset-0 bg-black/60" aria-hidden="true" onClick={onEnd} />
      )}

      {/* aria-live progress announcement. */}
      <div className="sr-only" aria-live="polite">
        {t("step", { current: stepIndex + 1, total })}: {step.title}
      </div>

      {/* Step card. */}
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        style={cardStyle}
        className={cn(
          "z-[201] rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-xl outline-none",
          "motion-safe:transition-all motion-safe:duration-200",
        )}
      >
        <div className="mb-2 flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-sm font-semibold leading-tight">
            {step.title}
          </h2>
          <button
            type="button"
            onClick={onEnd}
            aria-label={t("skip")}
            className="-mr-1 -mt-1 rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
          >
            <IconX className="size-4" />
          </button>
        </div>

        <p className="text-sm text-muted-foreground">{step.body}</p>

        <p className="mt-3 text-xs font-medium text-muted-foreground">
          {t("step", { current: stepIndex + 1, total })}
        </p>

        <div className="mt-3 flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={onEnd}>
            {t("skip")}
          </Button>
          <div className="flex items-center gap-2">
            {!isFirst && (
              <Button variant="outline" size="sm" onClick={onBack}>
                {t("back")}
              </Button>
            )}
            <Button size="sm" onClick={onNext}>
              {isLast ? t("done") : t("next")}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
