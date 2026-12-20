"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Checkbox } from "@/components/ui/checkbox";
import type { EditableRow } from "../lib/import-wizard";

/** Includes or leaves out every row; shows "some" (indeterminate) when only part are in. */
export function ImportIncludeAll({
  rows,
  onToggleAll,
  showLabel = false,
}: {
  rows: EditableRow[];
  onToggleAll: (include: boolean) => void;
  /** Show the words next to the box (the phone list has no column header to explain it). */
  showLabel?: boolean;
}) {
  const t = useTranslations("import");
  const ref = useRef<HTMLInputElement>(null);
  const included = rows.filter((r) => r.include).length;
  const all = rows.length > 0 && included === rows.length;
  const some = included > 0 && !all;

  useEffect(() => {
    if (ref.current) ref.current.indeterminate = some;
  }, [some]);

  const box = (
    <Checkbox
      ref={ref}
      aria-label={showLabel ? undefined : t("includeAll")}
      checked={all}
      onChange={(e) => onToggleAll(e.target.checked)}
      className="size-5 md:size-4"
    />
  );
  if (!showLabel) return box;
  return (
    <label className="flex min-h-10 items-center gap-3 text-sm font-medium">
      {box}
      {t("includeAll")}
    </label>
  );
}
