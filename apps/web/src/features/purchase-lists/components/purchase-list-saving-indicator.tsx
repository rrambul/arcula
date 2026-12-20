"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { IconCheck as Check, IconLoader2 as Spinner } from "@tabler/icons-react";
import { usePurchaseListsSaving } from "../api/use-purchase-lists";
import { cn } from "@/lib/utils";

/** How long "Saved" stays up after the last change lands. */
const SAVED_VISIBLE_MS = 2000;

/**
 * "Saving…" while any list change is on its way, then "Saved" for a moment.
 * Ticks and reorders update the screen at once, so this is the only sign that
 * the server has them too.
 */
export function PurchaseListSavingIndicator() {
  const t = useTranslations("purchaseLists");
  const tc = useTranslations("common");
  const saving = usePurchaseListsSaving() > 0;
  const [justSaved, setJustSaved] = useState(false);
  const wasSaving = useRef(false);

  useEffect(() => {
    if (saving) {
      wasSaving.current = true;
      setJustSaved(false);
      return;
    }
    if (!wasSaving.current) return;
    wasSaving.current = false;
    setJustSaved(true);
    const timer = setTimeout(() => setJustSaved(false), SAVED_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [saving]);

  const visible = saving || justSaved;

  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        "inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-opacity duration-300",
        visible ? "opacity-100" : "opacity-0",
      )}
    >
      {saving ? (
        <>
          <Spinner className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
          {tc("saving")}
        </>
      ) : justSaved ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden />
          {t("saved")}
        </>
      ) : null}
    </span>
  );
}
