"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { APP_VERSION } from "@/lib/app-version";
import { formatMonthLabel } from "@/lib/month-label";
import { CHANGELOG } from "../changelog-data";
import { INITIAL_RELEASES, groupReleasesByMonth } from "../lib/changelog-groups";
import { ChangelogRelease } from "./changelog-release";

/**
 * Every release, newest first, under one heading per month. Only the latest
 * {@link INITIAL_RELEASES} show at first; the rest wait behind a button.
 */
export function ChangelogList() {
  const t = useTranslations("changelog");
  const locale = useLocale();
  const [showAll, setShowAll] = useState(false);

  const shown = showAll ? CHANGELOG : CHANGELOG.slice(0, INITIAL_RELEASES);
  const hiddenCount = CHANGELOG.length - shown.length;

  return (
    <div className="max-w-3xl space-y-10">
      {groupReleasesByMonth(shown).map(({ month, releases }) => (
        <section key={month} aria-labelledby={`month-${month}`} className="space-y-4">
          <h2 id={`month-${month}`} className="font-display text-lg font-semibold tracking-tight">
            {formatMonthLabel(month, locale)}
          </h2>
          <ol className="space-y-4">
            {releases.map((entry) => (
              <li key={entry.version}>
                <ChangelogRelease entry={entry} isCurrent={entry.version === APP_VERSION} />
              </li>
            ))}
          </ol>
        </section>
      ))}
      {hiddenCount > 0 && (
        <Button variant="outline" onClick={() => setShowAll(true)}>
          {t("showEarlier", { count: hiddenCount })}
        </Button>
      )}
    </div>
  );
}
