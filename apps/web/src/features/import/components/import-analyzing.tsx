"use client";

import { useTranslations } from "next-intl";
import { IconLoader2 } from "@tabler/icons-react";
import { Skeleton } from "@/components/ui/skeleton";

/** What the upload card shows while the AI reads the file: which file, how long, and the rows to come. */
export function ImportAnalyzing({ fileName }: { fileName: string }) {
  const t = useTranslations("import");
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <div className="flex items-start gap-3">
        <IconLoader2
          aria-hidden
          className="mt-0.5 h-5 w-5 shrink-0 text-primary motion-safe:animate-spin"
        />
        <div className="space-y-1">
          <p className="font-medium">{t("analyzingTitle", { fileName })}</p>
          <p className="text-sm text-muted-foreground">{t("analyzingHint")}</p>
        </div>
      </div>
      <div aria-hidden className="space-y-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}
