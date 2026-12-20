"use client";

import { useTranslations } from "next-intl";
import type { getDefaultCategories } from "@arcula/shared-utils";
import { Button } from "@/components/ui/button";
import { starterCategoryGroups } from "../lib/onboarding-wizard";

interface OnboardingCategoriesStepProps {
  categories: ReturnType<typeof getDefaultCategories>;
  seeding: boolean;
  onSeed: () => void;
  onSkip: () => void;
}

/**
 * Step 2: show the starter categories. The chips only show them; nothing is
 * picked. There is no real "skip": GET /api/categories seeds this same set
 * for a user with none, so the second button says what happens, the suggested
 * categories are used, rather than promising to leave them out.
 */
export function OnboardingCategoriesStep({
  categories,
  seeding,
  onSeed,
  onSkip,
}: OnboardingCategoriesStepProps) {
  const t = useTranslations("onboarding");

  const { expenses, income } = starterCategoryGroups(categories);
  // Expenses and income in two labelled lists: both sets have an "Outros".
  const groups = [
    { id: "starter-expenses", label: t("starterExpenses"), items: expenses },
    { id: "starter-income", label: t("starterIncome"), items: income },
  ];

  return (
    <div className="space-y-5">
      {groups.map((group) => (
        <div key={group.id} className="space-y-2">
          <h2 id={group.id} className="text-sm font-medium text-muted-foreground">
            {group.label}
          </h2>
          <ul aria-labelledby={group.id} className="flex flex-wrap gap-2">
            {group.items.map((c) => (
              <li
                key={`${c.type}-${c.name}`}
                className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-sm text-foreground/80"
              >
                <span
                  aria-hidden
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: c.color }}
                />
                {c.name}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {/* Stacked on a phone: side by side, the two labels don't fit. */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button className="flex-1" onClick={onSeed} disabled={seeding}>
          {seeding ? t("adding") : t("addStarter")}
        </Button>
        <Button variant="outline" className="flex-1" onClick={onSkip} disabled={seeding}>
          {t("useSuggested")}
        </Button>
      </div>
    </div>
  );
}
