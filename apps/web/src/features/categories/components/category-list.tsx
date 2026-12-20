"use client";

import { useTranslations, useLocale } from "next-intl";
import type { Category } from "@arcula/shared-types";
import { CategoryType } from "@arcula/shared-types";
import { useCategories } from "../api/use-categories";
// Straight from the api folder: the budget-groups barrel imports this feature's.
import { useBudgetGroups } from "@/features/budget-groups/api/use-budget-groups";
import { CategoryFormDialog } from "./category-form-dialog";
import { CategoryDeleteDialog } from "./category-delete-dialog";
import { CategorySection } from "./category-section";
import { Button } from "@/components/ui/button";
import { IconPlus as Plus, IconTag as Tag } from "@tabler/icons-react";
import { PageHeader } from "@/components/ui/page-header";
import { ListSkeleton } from "@/components/ui/page-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadErrorAlert } from "@/components/ui/load-error-alert";
import { GUIDES } from "@/features/guides";
import { useDialogState } from "@/lib/use-dialog-state";

export function CategoryList() {
  const t = useTranslations("categories");
  const tc = useTranslations("common");
  const locale = useLocale();
  const { data: categories, isLoading, error, refetch } = useCategories();
  const { data: budgets } = useBudgetGroups();
  const dialog = useDialogState<{ create: undefined; edit: Category; delete: Category }>();
  const editCategory = dialog.targetOf("edit");
  const openEdit = (category: Category) => dialog.open("edit", category);
  const openDelete = (category: Category) => dialog.open("delete", category);

  const budgetNameById = new Map((budgets ?? []).map((b) => [b.id, b.name]));
  const budgetNameOf = (category: Category) =>
    category.budgetGroupId ? (budgetNameById.get(category.budgetGroupId) ?? null) : null;

  const header = (
    <PageHeader title={t("title")} description={t("description")} guide="categories">
      <Button onClick={() => dialog.open("create")} size="sm">
        <Plus aria-hidden className="mr-2 h-4 w-4" />
        {t("addCategory")}
      </Button>
    </PageHeader>
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        {header}
        <div className="grid gap-6 md:grid-cols-2" aria-busy="true">
          <ListSkeleton rows={6} />
          <ListSkeleton rows={4} />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        {header}
        <LoadErrorAlert message={t("loadError")} onRetry={() => void refetch()} error={error} />
      </div>
    );
  }

  const allCategories = categories ?? [];
  const expenseCategories = allCategories.filter((c) => c.type === CategoryType.EXPENSE);
  const receivableCategories = allCategories.filter((c) => c.type === CategoryType.RECEIVABLE);
  const hasNoCategories = expenseCategories.length === 0 && receivableCategories.length === 0;
  const guide = GUIDES.categories;
  const guideContent = guide ? (locale.startsWith("pt") ? guide.pt : guide.en) : undefined;

  return (
    <div className="space-y-6">
      {header}

      {hasNoCategories ? (
        <EmptyState
          icon={Tag}
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          tips={guideContent?.tips}
          actionLabel={t("addCategory")}
          onAction={() => dialog.open("create")}
        />
      ) : (
        // grid-cols-1, not an implicit column: an implicit track grows to its
        // longest name or budget chip, and the page scrolled sideways on phones.
        <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2 motion-stagger">
          <CategorySection
            title={tc("expenses")}
            categories={expenseCategories}
            budgetNameOf={budgetNameOf}
            showBudget
            onEdit={openEdit}
            onDelete={openDelete}
          />
          <CategorySection
            title={tc("income")}
            categories={receivableCategories}
            budgetNameOf={budgetNameOf}
            showBudget={false}
            onEdit={openEdit}
            onDelete={openDelete}
          />
        </div>
      )}

      <CategoryFormDialog
        open={dialog.isOpen("create")}
        onOpenChange={dialog.onOpenChange("create")}
      />
      <CategoryFormDialog
        open={!!editCategory}
        onOpenChange={dialog.onOpenChange("edit")}
        category={editCategory ?? undefined}
        budgetName={editCategory ? budgetNameOf(editCategory) : null}
      />
      <CategoryDeleteDialog
        target={dialog.targetOf("delete")}
        categories={allCategories}
        onClose={dialog.onClose("delete")}
      />
    </div>
  );
}
