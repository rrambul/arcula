"use client";

import { useEffect } from "react";
import { useMoneyPalette } from "@/lib/money-palette";

/**
 * Puts the chosen palette on <html> as `data-palette`, where globals.css remaps
 * the `--series-*` tokens. Renders nothing.
 */
export function MoneyPaletteSync() {
  const [palette] = useMoneyPalette();

  useEffect(() => {
    document.documentElement.dataset.palette = palette;
  }, [palette]);

  return null;
}
