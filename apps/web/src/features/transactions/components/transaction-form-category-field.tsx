"use client";

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import type { FieldErrors, UseFormRegisterReturn, UseFormReturn } from "react-hook-form";
import type { Category } from "@arcula/shared-types";
import type { CreateTransactionInput } from "@arcula/shared-validators";
import { useSuggestCategory } from "../api/use-suggest-category";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { FieldError } from "@/components/ui/field-error";
import { IconSparkles as Sparkles } from "@tabler/icons-react";

export interface CategorySuggestion {
  id: string;
  name: string;
}

/**
 * The AI category suggestion offered under the category select. Asked for on
 * title blur (new transactions only, once per title) and also fed by a receipt
 * scan; the user applies it with one click.
 */
export function useCategorySuggestion({
  isEditing,
  form,
  isPrefilledCategory = () => false,
}: {
  isEditing: boolean;
  form: Pick<UseFormReturn<CreateTransactionInput>, "getValues" | "setValue">;
  /**
   * Whether the category is one the form filled in (the last one used), not
   * the user's pick: the suggestion may still offer a better one.
   */
  isPrefilledCategory?: () => boolean;
}) {
  const suggestMutation = useSuggestCategory();
  const [suggestion, setSuggestion] = useState<CategorySuggestion | null>(null);
  const [lastSuggestedTitle, setLastSuggestedTitle] = useState("");
  const { getValues, setValue } = form;
  const userChoseCategory = () => !!getValues("categoryId") && !isPrefilledCategory();

  function maybeSuggestCategory() {
    if (isEditing) return;
    const title = getValues("title").trim();
    if (title.length < 3) return;
    if (userChoseCategory()) return;
    if (title === lastSuggestedTitle) return; // already asked for this title
    setLastSuggestedTitle(title);
    suggestMutation.mutate(
      { title, description: getValues("description"), type: getValues("type") },
      {
        onSuccess: (res) => {
          if (
            res.categoryId &&
            res.categoryName &&
            res.categoryId !== getValues("categoryId") &&
            !userChoseCategory()
          ) {
            setSuggestion({ id: res.categoryId, name: res.categoryName });
          }
        },
      },
    );
  }

  function applySuggestion() {
    if (!suggestion) return;
    setValue("categoryId", suggestion.id, { shouldValidate: true });
    setSuggestion(null);
  }

  /**
   * Forgets the suggestion and the title it was asked for (the dialog reopened).
   * Stable, so the dialog's open effect can depend on it without re-running.
   */
  const resetSuggestion = useCallback(() => {
    setSuggestion(null);
    setLastSuggestedTitle("");
  }, []);

  return { suggestion, setSuggestion, maybeSuggestCategory, applySuggestion, resetSuggestion };
}

/** Category select for the chosen type, its error, and the suggestion chip. */
export function TransactionFormCategoryField({
  registration,
  errors,
  categories,
  suggestion,
  onApplySuggestion,
}: {
  /**
   * register("categoryId"), called by the dialog so the field keeps its place
   * in react-hook-form's registration order (which decides what gets focus on
   * a failed submit).
   */
  registration: UseFormRegisterReturn<"categoryId">;
  errors: FieldErrors<CreateTransactionInput>;
  /** Already filtered to the form's type. */
  categories: Category[];
  suggestion: CategorySuggestion | null;
  onApplySuggestion: () => void;
}) {
  const t = useTranslations("transactions");

  return (
    <div className="space-y-2">
      <Label htmlFor="categoryId">{t("formCategory")}</Label>
      <Select
        id="categoryId"
        {...registration}
        aria-invalid={!!errors.categoryId}
        aria-describedby={errors.categoryId ? "categoryId-error" : undefined}
      >
        <option value="">{t("selectCategory")}</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
      <FieldError id="categoryId-error" error={errors.categoryId} />
      {suggestion && (
        <button
          type="button"
          onClick={onApplySuggestion}
          className="flex items-center gap-1.5 rounded-md border border-purple-300 bg-purple-50 px-2 py-1 text-xs font-medium text-purple-700 transition-colors hover:bg-purple-100 dark:border-purple-800 dark:bg-purple-950/40 dark:text-purple-300"
        >
          <Sparkles className="h-3 w-3" />
          {t("suggestedCategory", { name: suggestion.name })}
        </button>
      )}
    </div>
  );
}
