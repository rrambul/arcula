"use client";

import { useTranslations } from "next-intl";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/components/ui/money-input";
import { currencySymbol } from "@/lib/money-input";
import type { NewCardDraft } from "../lib/import-wizard";

const FIELDS: {
  key: keyof NewCardDraft;
  id: string;
  labelKey: string;
  /** A money field, typed the locale's way ("1.500,00"); the rest are text or a day. */
  money?: true;
  input?: { type: "number"; min: number; max: number };
}[] = [
  { key: "name", id: "nc-name", labelKey: "newCardName" },
  { key: "brand", id: "nc-brand", labelKey: "newCardBrand" },
  { key: "creditLimit", id: "nc-limit", labelKey: "newCardLimit", money: true },
  {
    key: "closingDay",
    id: "nc-closing",
    labelKey: "newCardClosing",
    input: { type: "number", min: 1, max: 31 },
  },
  {
    key: "dueDay",
    id: "nc-due",
    labelKey: "newCardDue",
    input: { type: "number", min: 1, max: 31 },
  },
];

/** The details of the card an import creates, shown when "new card" is the target. */
export function ImportNewCardFields({
  value,
  onChange,
}: {
  value: NewCardDraft;
  onChange: (patch: Partial<NewCardDraft>) => void;
}) {
  const t = useTranslations("import");
  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle as="h2" className="text-base">
          {t("newCardTitle")}
        </CardTitle>
        <CardDescription>{t("newCardDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {FIELDS.map((field) => {
          const Field = field.money ? MoneyInput : Input;
          return (
            <div key={field.key} className="space-y-1">
              <Label htmlFor={field.id}>{t(field.labelKey, { currency: currencySymbol() })}</Label>
              <Field
                id={field.id}
                {...field.input}
                value={value[field.key]}
                onChange={(e) => onChange({ [field.key]: e.target.value })}
              />
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
