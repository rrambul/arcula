"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Category } from "@arcula/shared-types";
import { isSystemCategory } from "@arcula/shared-utils";
import { useCategoryUsage, useDeleteCategory } from "../api/use-categories";
import { moveTargetsFor } from "../lib/category-move";
import { ApiError } from "@/lib/api-error";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

/**
 * Deletes a category. One that transactions use can't just go (the database
 * keeps every transaction under a category), so the dialog says how many use
 * it and asks where they move; the API moves them and deletes in one step.
 */
export function CategoryDeleteDialog({
  target,
  categories,
  onClose,
}: {
  target: Category | null;
  /** Every category, to offer the ones the transactions can move to. */
  categories: Category[];
  onClose: () => void;
}) {
  const t = useTranslations("categories");
  const deleteMutation = useDeleteCategory();
  const usage = useCategoryUsage(!!target);
  const [moveTo, setMoveTo] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Start clean each time the dialog opens for a category.
  const [openedFor, setOpenedFor] = useState<Category | null>(null);
  if (target !== openedFor) {
    setOpenedFor(target);
    setMoveTo("");
    setError(null);
  }

  const count = target ? (usage.data?.get(target.id) ?? 0) : 0;
  const inUse = count > 0;
  const targets = target ? moveTargetsFor(target, categories) : [];

  function handleDelete() {
    if (!target) return;
    const destination = inUse ? targets.find((c) => c.id === moveTo) : undefined;
    if (inUse && !destination) return;
    deleteMutation.mutate(
      { id: target.id, moveTo: destination?.id },
      {
        onSuccess: () => {
          toast.success(
            destination
              ? t("categoryDeletedMoved", { count, name: destination.name })
              : t("categoryDeleted"),
          );
          onClose();
        },
        onError: (e) => {
          // Someone filed a transaction under it since the dialog opened.
          if (e instanceof ApiError && e.statusCode === 409) {
            void usage.refetch();
            setError(t("deleteInUseConflict"));
          } else {
            setError(t("deleteFailed"));
          }
        },
      },
    );
  }

  const description = !target
    ? null
    : inUse
      ? t("deleteInUse", { name: target.name, count })
      : t("deleteConfirmation", { name: target.name });

  return (
    <ConfirmDeleteDialog
      open={!!target}
      title={t("deleteCategory")}
      description={
        usage.isPending ? (
          // A span: the description is a <p>, which can't hold the Skeleton's div.
          <span
            aria-busy="true"
            className="inline-block h-4 w-64 animate-pulse rounded-md bg-muted"
          />
        ) : (
          description
        )
      }
      isPending={deleteMutation.isPending}
      onConfirm={handleDelete}
      onClose={onClose}
      confirmLabel={inUse ? t("deleteMoveAndDelete") : undefined}
      confirmDisabled={usage.isPending || (inUse && !moveTo)}
    >
      {(inUse || error || (target && isSystemCategory(target))) && (
        <div className="space-y-3">
          {inUse &&
            (targets.length > 0 ? (
              <div className="space-y-2">
                <Label htmlFor="category-move-to">{t("deleteMoveTo")}</Label>
                <Select
                  id="category-move-to"
                  value={moveTo}
                  onChange={(e) => {
                    setMoveTo(e.target.value);
                    setError(null);
                  }}
                >
                  <option value="" disabled>
                    {t("deleteMovePlaceholder")}
                  </option>
                  {targets.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{t("deleteNoMoveTarget")}</p>
            ))}
          {target && isSystemCategory(target) && (
            <p className="text-xs text-muted-foreground">{t("deleteSystemNote")}</p>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      )}
    </ConfirmDeleteDialog>
  );
}
