"use client";

import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { IconWifiOff as WifiOff } from "@tabler/icons-react";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/** Says the data on screen is the last copy and that changes can't be saved. */
export function OfflineBanner() {
  const t = useTranslations("pwa");
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  if (online) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 bg-amber-100 px-3 pb-1.5 pt-[calc(0.375rem+env(safe-area-inset-top))] text-xs font-medium text-amber-900 shadow-sm dark:bg-amber-950 dark:text-amber-200"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden />
      {t("offlineBanner")}
    </div>
  );
}
