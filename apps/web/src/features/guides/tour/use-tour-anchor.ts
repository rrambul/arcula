import { useCallback, useEffect, useState } from "react";
import { anchorSelector, type Rect } from "./tour-position";

/**
 * The rect of the step's anchor element, kept current: scrolled into view on
 * each step, then measured again on scroll, resize and when the anchor resizes.
 * Null when the step has no anchor or the anchor is not on the page.
 */
export function useTourAnchor(anchor: string | undefined, stepIndex: number): Rect | null {
  const [anchorRect, setAnchorRect] = useState<Rect | null>(null);

  // ---- Measure the anchor element ----
  const measure = useCallback(() => {
    if (!anchor || typeof document === "undefined") {
      setAnchorRect(null);
      return null;
    }
    const el = document.querySelector(anchorSelector(anchor));
    if (!el) {
      setAnchorRect(null);
      return null;
    }
    const r = el.getBoundingClientRect();
    setAnchorRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    return el;
  }, [anchor]);

  // Scroll the anchor into view on step change, then measure.
  useEffect(() => {
    if (typeof document === "undefined") return;
    let el: Element | null = null;
    if (anchor) {
      el = document.querySelector(anchorSelector(anchor));
      el?.scrollIntoView({ block: "center", behavior: "auto" });
    }
    // Measure after the scroll lands.
    const id = requestAnimationFrame(() => measure());
    return () => cancelAnimationFrame(id);
  }, [anchor, stepIndex, measure]);

  // Reposition on resize/scroll and when the anchor itself resizes.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onReposition = () => measure();
    window.addEventListener("scroll", onReposition, true);
    window.addEventListener("resize", onReposition);

    let observer: ResizeObserver | null = null;
    if (anchor) {
      const el = document.querySelector(anchorSelector(anchor));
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
  }, [anchor, measure]);

  return anchorRect;
}
