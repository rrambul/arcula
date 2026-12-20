"use client";

import { useTranslations } from "next-intl";
import { IconAlertTriangle as AlertTriangle } from "@tabler/icons-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

/**
 * What the user should know while reviewing: rows the parser skipped, and that
 * the AI was off so every category is theirs to pick. Stays on screen for the
 * whole review instead of a toast that leaves.
 */
export function ImportReviewNotices({
  warnings,
  aiAssisted,
}: {
  warnings: string[];
  aiAssisted: boolean;
}) {
  const t = useTranslations("import");
  const notes = aiAssisted ? warnings : [...warnings, t("aiDisabledNote")];
  if (notes.length === 0) return null;
  return (
    <Alert
      role="status"
      className="border-amber-700/30 bg-amber-500/[0.06] py-3 dark:border-amber-400/30"
    >
      <AlertTriangle aria-hidden className="h-4 w-4 !text-amber-700 dark:!text-amber-400" />
      <AlertDescription className="text-amber-700 dark:text-amber-400">
        {notes.length === 1 ? (
          <p>{notes[0]}</p>
        ) : (
          <ul className="list-disc space-y-0.5 pl-4">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        )}
      </AlertDescription>
    </Alert>
  );
}
