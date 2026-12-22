"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { IconHelpCircle } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { GUIDES } from "./guide-content";
import { FeatureGuideDialog } from "./feature-guide-dialog";
import { useSeenGuides } from "./use-seen-guides";
import { useGuideNudgesEnabled } from "./use-guide-nudges";
import { TourInvite } from "./tour";

interface HelpButtonProps {
  guideKey: string;
}

export function HelpButton({ guideKey }: HelpButtonProps) {
  const t = useTranslations("guides");
  const locale = useLocale();
  const { hasSeen, markSeen } = useSeenGuides();
  const { enabled: nudgesEnabled } = useGuideNudgesEnabled();
  const [open, setOpen] = useState(false);

  const entry = GUIDES[guideKey];
  // First-run nudge: a subtle dot until this guide is opened, opt-out via settings.
  const showNudge = !!entry && nudgesEnabled && !hasSeen(guideKey);

  if (!entry) return null;

  const c = locale.startsWith("pt") ? entry.pt : entry.en;

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      markSeen(guideKey);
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
      {/* A page with a coachmark tour offers it here, next to its help, instead
          of starting it on arrival. */}
      {entry.tour && <TourInvite tourId={entry.tour} />}
      {open && <FeatureGuideDialog guideKey={guideKey} open onOpenChange={handleOpenChange} />}
    </>
  );
}
