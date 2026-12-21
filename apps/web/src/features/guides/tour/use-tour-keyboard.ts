import { useEffect, type RefObject } from "react";

/**
 * The tour card's focus and keys: focus moves into the card on each step and
 * back to where it was when the tour ends; Escape ends, Right/Enter go on,
 * Left goes back, and Tab stays inside the card.
 */
export function useTourKeyboard(
  cardRef: RefObject<HTMLDivElement | null>,
  stepIndex: number,
  onNext: () => void,
  onBack: () => void,
  onEnd: () => void,
): void {
  // ---- Focus management ----
  useEffect(() => {
    const restoreFocus = document.activeElement as HTMLElement | null;
    return () => {
      restoreFocus?.focus();
    };
  }, []);

  useEffect(() => {
    // Move focus into the card whenever the step changes.
    cardRef.current?.focus();
  }, [cardRef, stepIndex]);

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
  }, [cardRef, onNext, onBack, onEnd]);
}
