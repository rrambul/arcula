"use client";

import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Comma-separated tags, kept as typed until the dialog parses them on submit. */
export function TransactionFormTagsField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useTranslations("transactions");

  return (
    <div className="space-y-2">
      <Label htmlFor="tags">{t("formTags")}</Label>
      <Input
        id="tags"
        placeholder={t("formTagsPlaceholder")}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby="tags-hint"
      />
      <p id="tags-hint" className="text-xs text-muted-foreground">
        {t("tagsHint")}
      </p>
    </div>
  );
}
