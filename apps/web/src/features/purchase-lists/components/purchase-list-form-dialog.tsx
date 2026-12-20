"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { PurchaseList } from "@arcula/shared-types";
import { createPurchaseListSchema, type CreatePurchaseListInput } from "@arcula/shared-validators";
import { IconListCheck as ListCheck } from "@tabler/icons-react";
import { useCreatePurchaseList, useUpdatePurchaseList } from "../api/use-purchase-lists";
import { listFormValues, type ListFormValues } from "../lib/purchase-list-form";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FieldError } from "@/components/ui/field-error";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The list to rename; omit to create one. */
  list?: PurchaseList;
  /** Called with the new list after a create (the overview opens it). */
  onCreated?: (list: PurchaseList) => void;
}

/** Creates a list, or renames one and edits its notes. */
export function PurchaseListFormDialog({ open, onOpenChange, list, onCreated }: Props) {
  const t = useTranslations("purchaseLists");
  const tc = useTranslations("common");
  const createMutation = useCreatePurchaseList();
  const updateMutation = useUpdatePurchaseList();
  const isEditing = !!list;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ListFormValues, unknown, CreatePurchaseListInput>({
    resolver: zodResolver(createPurchaseListSchema),
    defaultValues: listFormValues(),
  });

  useEffect(() => {
    if (open) reset(listFormValues(list));
  }, [open, list, reset]);

  async function onSubmit(data: CreatePurchaseListInput) {
    try {
      if (list) {
        await updateMutation.mutateAsync({ id: list.id, data });
        toast.success(t("listUpdated"));
        onOpenChange(false);
      } else {
        const created = await createMutation.mutateAsync(data);
        toast.success(t("listCreated"));
        onOpenChange(false);
        onCreated?.(created);
      }
    } catch {
      // The global mutation handler already showed the error.
    }
  }

  const isPending = isEditing ? updateMutation.isPending : createMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ListCheck className="h-5 w-5" />
            {isEditing ? t("editList") : t("newList")}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="list-name">{t("formName")}</Label>
            <Input
              id="list-name"
              placeholder={t("formNamePlaceholder")}
              {...register("name")}
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? "list-name-error" : undefined}
            />
            <FieldError id="list-name-error" error={errors.name} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="list-notes">{t("formNotes")}</Label>
            <Textarea
              id="list-notes"
              rows={3}
              placeholder={t("formNotesPlaceholder")}
              {...register("notes")}
              aria-invalid={!!errors.notes}
              aria-describedby={errors.notes ? "list-notes-error" : undefined}
            />
            <FieldError id="list-notes-error" error={errors.notes} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? tc("saving") : isEditing ? tc("save") : t("createList")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
