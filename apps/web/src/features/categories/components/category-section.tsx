"use client";

import { useTranslations } from "next-intl";
import type { Category } from "@arcula/shared-types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CategoryRow } from "./category-row";

interface CategorySectionProps {
  title: string;
  categories: Category[];
  /** The name of the budget a category feeds, or null. */
  budgetNameOf: (category: Category) => string | null;
  /** Expense categories show their budget; income ones never have one. */
  showBudget: boolean;
  onEdit: (cat: Category) => void;
  onDelete: (cat: Category) => void;
}

/** One of the two category lists (expenses, income): a titled card with a row per category. */
export function CategorySection({
  title,
  categories,
  budgetNameOf,
  showBudget,
  onEdit,
  onDelete,
}: CategorySectionProps) {
  const t = useTranslations("categories");

  return (
    <Card>
      <CardHeader>
        {/* The count sits beside the heading, not in it: inside, a screen
            reader heard "Despesas8". */}
        <div className="flex items-baseline gap-2">
          <CardTitle as="h2" className="text-lg">
            {title}
          </CardTitle>
          <span className="text-sm tabular-nums text-muted-foreground">
            <span aria-hidden>{categories.length}</span>
            <span className="sr-only">{t("categoryCount", { count: categories.length })}</span>
          </span>
        </div>
      </CardHeader>
      <CardContent>
        {categories.length === 0 ? (
          <p className="rounded-md border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">
            {t("noCategories")}
          </p>
        ) : (
          <ul className="space-y-2">
            {categories.map((cat) => (
              <CategoryRow
                key={cat.id}
                category={cat}
                budgetName={budgetNameOf(cat)}
                showBudget={showBudget}
                onEdit={() => onEdit(cat)}
                onDelete={() => onDelete(cat)}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
