import { useCallback } from "react";
import { useLocale } from "next-intl";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { Category, CategoryUsage } from "@arcula/shared-types";
import type { CreateCategoryInput, UpdateCategoryInput } from "@arcula/shared-validators";

const CATEGORIES_KEY = ["categories"];
const USAGE_KEY = ["categories", "usage"];

/**
 * The category list in the language the user reads the app in: the API seeds
 * starters in it and renames the categories it named (system ones, starters
 * never renamed) into it before answering.
 */
function categoriesPath(locale: string): string {
  return `/categories?locale=${encodeURIComponent(locale)}`;
}

export function useCategories() {
  const locale = useLocale();
  return useQuery({
    queryKey: CATEGORIES_KEY,
    queryFn: () => apiClient.get<Category[]>(categoriesPath(locale)),
  });
}

/**
 * For a language switch: has the API rename the app-named categories into
 * the new language, then refetches every query, since category names show up
 * in most of them (transactions, summaries, budgets…).
 */
export function useApplyCategoryLanguage(): (locale: string) => Promise<void> {
  const queryClient = useQueryClient();
  return useCallback(
    async (locale: string) => {
      try {
        await apiClient.get<Category[]>(categoriesPath(locale));
      } catch {
        // The next categories load renames them anyway; the switch goes on.
      }
      await queryClient.invalidateQueries();
    },
    [queryClient],
  );
}

/**
 * How many transactions each category holds, by id (a category with none is
 * absent). The delete and type-change dialogs read it before they act.
 */
export function useCategoryUsage(enabled = true) {
  return useQuery({
    queryKey: USAGE_KEY,
    enabled,
    queryFn: () => apiClient.get<CategoryUsage[]>("/categories/usage"),
    select: (rows) => new Map(rows.map((r) => [r.categoryId, r.transactionCount])),
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateCategoryInput) => apiClient.post<Category>("/categories", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY }),
  });
}

/**
 * Creates a starter set of categories as one action: a failure shows one error,
 * not one per category, and trying again only adds the ones still missing
 * (same name and type), so a half-finished first try leaves no duplicates.
 */
export function useSeedCategories() {
  const queryClient = useQueryClient();
  const locale = useLocale();
  return useMutation({
    mutationFn: async (categories: CreateCategoryInput[]) => {
      const existing = await apiClient.get<Category[]>(categoriesPath(locale));
      const have = new Set(existing.map((c) => `${c.type}:${c.name}`));
      const missing = categories.filter((c) => !have.has(`${c.type}:${c.name}`));
      await Promise.all(missing.map((c) => apiClient.post<Category>("/categories", c)));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY }),
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCategoryInput }) =>
      apiClient.patch<Category>(`/categories/${id}`, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY });
      // A category that became income leaves its budget.
      void queryClient.invalidateQueries({ queryKey: ["budget-groups"] });
      void queryClient.invalidateQueries({ queryKey: ["summary"] });
    },
  });
}

/**
 * Deletes a category. One in use needs `moveTo`, a category of the same type
 * its transactions move to first (the API answers 409 without it).
 */
export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, moveTo }: { id: string; moveTo?: string }) =>
      apiClient.delete(
        moveTo ? `/categories/${id}?moveTo=${encodeURIComponent(moveTo)}` : `/categories/${id}`,
      ),
    // The delete dialog says what went wrong itself, with the next step.
    meta: { suppressErrorToast: true },
    onSuccess: (_data, { moveTo }) => {
      void queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY });
      void queryClient.invalidateQueries({ queryKey: ["budget-groups"] });
      if (moveTo) {
        void queryClient.invalidateQueries({ queryKey: ["transactions"] });
        void queryClient.invalidateQueries({ queryKey: ["summary"] });
      }
    },
  });
}
