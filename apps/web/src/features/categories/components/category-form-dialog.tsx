"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { CategoryType } from "@arcula/shared-types";
import type { Category } from "@arcula/shared-types";
import { createCategorySchema, type CreateCategoryInput } from "@arcula/shared-validators";
import { isSystemCategory, resolveCategoryIcon } from "@arcula/shared-utils";
import { useCategoryUsage, useCreateCategory, useUpdateCategory } from "../api/use-categories";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { ColorPicker } from "@/components/ui/color-picker";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { FieldError } from "@/components/ui/field-error";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category?: Category;
  /** The budget the edited category feeds, to say it leaves it on a switch to income. */
  budgetName?: string | null;
}

export function CategoryFormDialog({ open, onOpenChange, category, budgetName = null }: Props) {
  const t = useTranslations("categories");
  const tc = useTranslations("common");
  const isEditing = !!category;
  const createMutation = useCreateCategory();
  const updateMutation = useUpdateCategory();
  const isPending = createMutation.isPending || updateMutation.isPending;
  const usage = useCategoryUsage(open && !!category);
  // The ledger finds its own categories by name and type, so the API keeps
  // both; only the icon and the color change.
  const locked = !!category && isSystemCategory(category);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CreateCategoryInput>({
    resolver: zodResolver(createCategorySchema),
    defaultValues: {
      name: "",
      type: CategoryType.EXPENSE,
      color: "#6366f1",
      icon: null,
    },
  });

  useEffect(() => {
    if (open) {
      reset(
        category
          ? {
              name: category.name,
              type: category.type,
              color: category.color,
              icon: resolveCategoryIcon(category.icon),
            }
          : { name: "", type: CategoryType.EXPENSE, color: "#6366f1", icon: null },
      );
    }
  }, [open, category, reset]);

  // What the type field says under it when editing: how many transactions use
  // the category, and, once the type changes, what that does and does not do.
  const count = category ? (usage.data?.get(category.id) ?? 0) : 0;
  const typeChanged = !!category && watch("type") !== category.type;
  const typeNotes: Array<{ text: string; warn: boolean }> = [];
  if (category && usage.data) typeNotes.push({ text: t("usageCount", { count }), warn: false });
  if (typeChanged && count > 0) typeNotes.push({ text: t("typeChangeWarning"), warn: true });
  if (typeChanged && watch("type") === CategoryType.RECEIVABLE && budgetName) {
    typeNotes.push({ text: t("typeChangeLeavesBudget", { budget: budgetName }), warn: true });
  }

  function onSubmit(data: CreateCategoryInput) {
    if (isEditing) {
      updateMutation.mutate(
        { id: category.id, data },
        {
          onSuccess: () => {
            toast.success(t("categoryUpdated"));
            onOpenChange(false);
          },
        },
      );
    } else {
      createMutation.mutate(data, {
        onSuccess: () => {
          toast.success(t("categoryCreated"));
          onOpenChange(false);
        },
      });
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEditing ? t("editCategory") : t("newCategory")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">{t("formName")}</Label>
            <Input
              id="name"
              placeholder={t("formNamePlaceholder")}
              {...register("name")}
              readOnly={locked}
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? "name-error" : locked ? "name-locked" : undefined}
            />
            <FieldError id="name-error" error={errors.name} />
            {locked && (
              <p id="name-locked" className="text-xs text-muted-foreground">
                {t("systemLocked")}
              </p>
            )}
          </div>

          {locked ? (
            <div className="space-y-1">
              <p className="text-sm font-medium leading-none">{t("formType")}</p>
              <p className="text-sm">
                {category.type === CategoryType.EXPENSE ? t("typeExpense") : t("typeIncome")}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="type">{t("formType")}</Label>
              <Select
                id="type"
                {...register("type")}
                aria-invalid={!!errors.type}
                aria-describedby={
                  errors.type ? "type-error" : typeNotes.length > 0 ? "type-notes" : undefined
                }
              >
                <option value={CategoryType.EXPENSE}>{t("typeExpense")}</option>
                <option value={CategoryType.RECEIVABLE}>{t("typeIncome")}</option>
              </Select>
              <FieldError id="type-error" error={errors.type} />
              {typeNotes.length > 0 && (
                <div id="type-notes" className="space-y-1 text-xs">
                  {typeNotes.map((note) => (
                    <p
                      key={note.text}
                      className={
                        note.warn ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground"
                      }
                    >
                      {note.text}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="icon">{t("formIcon")}</Label>
            <EmojiPicker
              id="icon"
              value={watch("icon")}
              onChange={(v) => setValue("icon", v, { shouldDirty: true })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="color">{t("formColor")}</Label>
            <ColorPicker
              id="color"
              ariaLabel={t("formColor")}
              value={watch("color")}
              onChange={(v) => setValue("color", v, { shouldDirty: true, shouldValidate: true })}
            />
            <FieldError id="color-error" error={errors.color} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? tc("saving") : isEditing ? tc("update") : tc("create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
