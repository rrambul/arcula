"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { track } from "@/lib/analytics";
import { GUIDES } from "./guide-content";
import { FeatureGuideDialog } from "./feature-guide-dialog";
import { useSeenGuides } from "./use-seen-guides";

/**
 * Reads the `?guide=<key>` query param and opens that feature's guide dialog.
 * The convention across the app: any link to `<route>?guide=<key>` lands on the
 * feature's own page and this component (mounted once in the dashboard layout)
 * pops the matching guide. On close it strips only the `guide` param, leaving
 * every other query param intact. Opening a guide this way counts as seen, the
 * same as through its "?" button, so the Learn hub's check marks fill in.
 */
function GuideDeepLinkInner() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { markSeen } = useSeenGuides();

  const param = searchParams.get("guide");
  const guideKey = param && GUIDES[param] ? param : null;

  useEffect(() => {
    if (!guideKey) return;
    markSeen(guideKey);
    track("guide_opened", { feature: guideKey, source: "deep_link" });
  }, [guideKey, markSeen]);

  if (!guideKey) return null;

  function handleOpenChange(open: boolean) {
    if (open) return;
    const next = new URLSearchParams(searchParams.toString());
    next.delete("guide");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return (
    <FeatureGuideDialog key={guideKey} guideKey={guideKey} open onOpenChange={handleOpenChange} />
  );
}

export function GuideDeepLink() {
  // useSearchParams() requires a Suspense boundary in Next 15.
  return (
    <Suspense fallback={null}>
      <GuideDeepLinkInner />
    </Suspense>
  );
}
