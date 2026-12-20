"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { IconHelpCircle } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { GUIDES } from "./guide-content";
import { FeatureGuideDialog } from "./feature-guide-dialog";
import { useSeenGuides } from "./use-seen-guides";
import { useGuideNudgesEnabled } from "./use-guide-nudges";

interface HelpButtonProps {
  guideKey: string;
}

export function HelpButton({ guideKey }: HelpButtonProps) {
  const t = useTranslations("guides");
  const locale = useLocale();
  const { hasSeen, markSeen, hydrated } = useSeenGuides();
  const { enabled: nudgesEnabled } = useGuideNudgesEnabled();
  const [open, setOpen] = useState(false);

  const entry = GUIDES[guideKey];
  // First-run nudge: a subtle dot until this guide is opened, opt-out via settings.
  const showNudge = !!entry && nudgesEnabled && !hasSeen(guideKey);

  // Fire once when the dot genuinely becomes visible — the ref blocks re-render
  // repeats so this never spams per render.
  const nudgeTrackedRef = useRef(false);
  useEffect(() => {
    // Wait for the seen-set to hydrate so a pre-hydration flash of the dot on a
    // genuinely-seen guide doesn't count as a shown nudge.
    if (hydrated && showNudge && !nudgeTrackedRef.current) {
      nudgeTrackedRef.current = true;
      track("guide_nudge_shown", { feature: guideKey });
    }
  }, [hydrated, showNudge, guideKey]);

  if (!entry) return null;

  const c = locale.startsWith("pt") ? entry.pt : entry.en;

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      // Read showNudge before markSeen flips it: a converted nudge.
      if (showNudge) track("guide_nudge_converted", { feature: guideKey });
      markSeen(guideKey);
      track("guide_opened", { feature: guideKey });
    }
  }

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="relative size-8 text-muted-foreground"
        aria-label={t("helpLabel", { feature: c.title })}
        onClick={() => handleOpenChange(true)}
      >
        <IconHelpCircle className="size-5" />
        {showNudge && (
          <span
            className="pointer-events-none absolute right-1 top-1 flex size-2"
            aria-hidden="true"
          >
            <span className="absolute inline-flex h-full w-full rounded-full bg-primary/60 motion-safe:animate-ping" />
            <span className="relative inline-flex size-2 rounded-full bg-primary" />
          </span>
        )}
      </Button>
      {open && <FeatureGuideDialog guideKey={guideKey} open onOpenChange={handleOpenChange} />}
    </>
  );
}
