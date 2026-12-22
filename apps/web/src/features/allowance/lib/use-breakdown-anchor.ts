"use client";

import { useEffect } from "react";

/**
 * The dashboard anchor of the allowance card. Linking to `/#allowance-breakdown`
 * (the budgets page does, when the targets leave more than the month's plan)
 * opens the card's breakdown and scrolls to it.
 */
export const ALLOWANCE_BREAKDOWN_ID = "allowance-breakdown";

/** The link that lands on the dashboard with the allowance breakdown open. */
export const ALLOWANCE_BREAKDOWN_HREF = `/#${ALLOWANCE_BREAKDOWN_ID}`;

/**
 * Opens the breakdown when the URL points at it: on arrival once the card has
 * its data (`ready`), and on a later same-page link. The anchor sits around the
 * card, so the scroll waits for the card to be drawn.
 */
export function useBreakdownAnchor(ready: boolean, open: (value: boolean) => void): void {
  useEffect(() => {
    if (!ready) return;
    const check = () => {
      if (window.location.hash !== `#${ALLOWANCE_BREAKDOWN_ID}`) return;
      open(true);
      document.getElementById(ALLOWANCE_BREAKDOWN_ID)?.scrollIntoView({ block: "start" });
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, [ready, open]);
}
