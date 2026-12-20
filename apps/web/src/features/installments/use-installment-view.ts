"use client";

import { createPersistedValue, usePersistedValue } from "@/lib/stores/persisted-store";

export const INSTALLMENT_VIEWS = ["table", "cards", "grid", "month"] as const;

export type ViewMode = (typeof INSTALLMENT_VIEWS)[number];

/** The table is the densest view, so it's what the page opens on by default. */
export const DEFAULT_INSTALLMENT_VIEW: ViewMode = "table";

function isViewMode(value: string | null): value is ViewMode {
  return value !== null && (INSTALLMENT_VIEWS as readonly string[]).includes(value);
}

const installmentViewStore = createPersistedValue<ViewMode>({
  key: "arcula:installments:view",
  initial: DEFAULT_INSTALLMENT_VIEW,
  parse: (raw) => (isViewMode(raw) ? raw : undefined),
  serialize: (view) => view,
});

/**
 * The installments view toggle, remembered per browser: whichever view the user
 * last picked is what the page opens on next time. Starts on the default so the
 * server render and the first client render agree, then restores the stored
 * choice after mount.
 */
export function useInstallmentView(): [ViewMode, (view: ViewMode) => void] {
  return usePersistedValue(installmentViewStore);
}
