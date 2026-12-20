"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { IconX } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import type { TourStep } from "./tour-content";

interface TourOverlayProps {
  steps: TourStep[];
  stepIndex: number;
  onNext: () => void;
  onBack: () => void;
  onEnd: () => void;
}

/** A measured rect for the spotlight cut-out. */
interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const SPOTLIGHT_PAD = 4;
const VIEWPORT_MARGIN = 8;
const CARD_GAP = 12;
const CARD_WIDTH = 320;

/** Build the attribute selector for a data-tour key. */
function anchorSelector(anchor: string): string {
  return `[data-tour="${CSS.escape(anchor)}"]`;
}

export function TourOverlay({ steps, stepIndex, onNext, onBack, onEnd }: TourOverlayProps) {
  const t = useTranslations("guides");
  const isMobile = useIsMobile();
  const cardRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  const step = steps[stepIndex];
  const total = steps.length;
  const isLast = stepIndex >= total - 1;
  const isFirst = stepIndex <= 0;

  const [anchorRect, setAnchorRect] = useState<Rect | null>(null);
  const [cardSize, setCardSize] = useState<{ width: number; height: number }>({
    width: CARD_WIDTH,
    height: 0,
  });

  // ---- Measure the anchor element ----
  const measure = useCallback(() => {
    if (!step?.anchor || typeof document === "undefined") {
      setAnchorRect(null);
      return null;
    }
    const el = document.querySelector(anchorSelector(step.anchor));
    if (!el) {
      setAnchorRect(null);
      return null;
    }
    const r = el.getBoundingClientRect();
    setAnchorRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    return el;
  }, [step?.anchor]);

  // Scroll the anchor into view on step change, then measure.
  useEffect(() => {
    if (typeof document === "undefined") return;
    let el: Element | null = null;
    if (step?.anchor) {
      el = document.querySelector(anchorSelector(step.anchor));
      el?.scrollIntoView({ block: "center", behavior: "auto" });
    }
    // Measure after the scroll lands.
    const id = requestAnimationFrame(() => measure());
    return () => cancelAnimationFrame(id);
  }, [step?.anchor, stepIndex, measure]);

  // Reposition on resize/scroll and when the anchor itself resizes.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onReposition = () => measure();
    window.addEventListener("scroll", onReposition, true);
    window.addEventListener("resize", onReposition);

    let observer: ResizeObserver | null = null;
    if (step?.anchor) {
      const el = document.querySelector(anchorSelector(step.anchor));
      if (el && typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(() => measure());
        observer.observe(el);
      }
    }
    return () => {
      window.removeEventListener("scroll", onReposition, true);
      window.removeEventListener("resize", onReposition);
      observer?.disconnect();
    };
  }, [step?.anchor, measure]);

  // Track the card's own size so we can clamp it within the viewport.
  useLayoutEffect(() => {
    if (cardRef.current) {
      const r = cardRef.current.getBoundingClientRect();
      setCardSize({ width: r.width, height: r.height });
    }
  }, [stepIndex, anchorRect, isMobile]);

  // ---- Focus management ----
  useEffect(() => {
    restoreFocusRef.current = document.activeElement as HTMLElement | null;
    return () => {
      restoreFocusRef.current?.focus();
    };
  }, []);

  useEffect(() => {
    // Move focus into the card whenever the step changes.
    cardRef.current?.focus();
  }, [stepIndex]);

  // ---- Keyboard handling + focus trap ----
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onEnd();
        return;
      }
      if (e.key === "ArrowRight" || e.key === "Enter") {
        // Let the explicit buttons handle their own Enter; only act on the card.
        if (e.key === "Enter" && e.target instanceof HTMLButtonElement) return;
        e.preventDefault();
        onNext();
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        onBack();
        return;
      }
      if (e.key === "Tab") {
        const card = cardRef.current;
        if (!card) return;
        const focusables = card.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        );
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!first || !last) return;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onNext, onBack, onEnd]);

  if (typeof document === "undefined" || !step) return null;

  const titleId = "tour-step-title";
  const placement = step.placement ?? "auto";

  // ---- Compute card position ----
  let cardStyle: React.CSSProperties;

  if (isMobile) {
    // Pinned bottom sheet, above the bottom-nav (which sits ~64px tall).
    cardStyle = {
      position: "fixed",
      left: VIEWPORT_MARGIN,
      right: VIEWPORT_MARGIN,
      bottom: 80,
      maxWidth: "none",
    };
  } else if (anchorRect) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = cardSize.width || CARD_WIDTH;
    const h = cardSize.height || 0;

    const spaceBelow = vh - (anchorRect.top + anchorRect.height);
    const spaceAbove = anchorRect.top;
    const spaceRight = vw - (anchorRect.left + anchorRect.width);
    const spaceLeft = anchorRect.left;

    let resolved = placement;
    if (resolved === "auto") {
      resolved = spaceBelow >= h + CARD_GAP || spaceBelow >= spaceAbove ? "bottom" : "top";
    } else if (resolved === "bottom" && spaceBelow < h + CARD_GAP && spaceAbove > spaceBelow) {
      resolved = "top";
    } else if (resolved === "top" && spaceAbove < h + CARD_GAP && spaceBelow > spaceAbove) {
      resolved = "bottom";
    } else if (resolved === "right" && spaceRight < w + CARD_GAP && spaceLeft > spaceRight) {
      resolved = "left";
    } else if (resolved === "left" && spaceLeft < w + CARD_GAP && spaceRight > spaceLeft) {
      resolved = "right";
    }

    let top: number;
    let left: number;
    if (resolved === "bottom") {
      top = anchorRect.top + anchorRect.height + CARD_GAP;
      left = anchorRect.left + anchorRect.width / 2 - w / 2;
    } else if (resolved === "top") {
      top = anchorRect.top - h - CARD_GAP;
      left = anchorRect.left + anchorRect.width / 2 - w / 2;
    } else if (resolved === "right") {
      top = anchorRect.top + anchorRect.height / 2 - h / 2;
      left = anchorRect.left + anchorRect.width + CARD_GAP;
    } else {
      top = anchorRect.top + anchorRect.height / 2 - h / 2;
      left = anchorRect.left - w - CARD_GAP;
    }

    // Clamp within the viewport with an 8px margin.
    left = Math.min(Math.max(left, VIEWPORT_MARGIN), vw - w - VIEWPORT_MARGIN);
    top = Math.min(Math.max(top, VIEWPORT_MARGIN), vh - h - VIEWPORT_MARGIN);

    cardStyle = { position: "fixed", top, left, width: w };
  } else {
    // No anchor (or anchor absent): center the card.
    cardStyle = {
      position: "fixed",
      top: "50%",
      left: "50%",
      transform: "translate(-50%, -50%)",
      width: CARD_WIDTH,
      maxWidth: `calc(100vw - ${VIEWPORT_MARGIN * 2}px)`,
    };
  }

  const spotlight = anchorRect
    ? {
        top: anchorRect.top - SPOTLIGHT_PAD,
        left: anchorRect.left - SPOTLIGHT_PAD,
        width: anchorRect.width + SPOTLIGHT_PAD * 2,
        height: anchorRect.height + SPOTLIGHT_PAD * 2,
      }
    : null;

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
