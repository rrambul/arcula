"use client";

import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { PurchaseListItem } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import {
  createPurchaseListItemSchema,
  MAX_LIST_ITEM_QUANTITY,
  type CreatePurchaseListItemInput,
} from "@arcula/shared-validators";
import { IconPencil as Pencil } from "@tabler/icons-react";
import { useUpdatePurchaseListItem } from "../api/use-purchase-lists";
import { lineTotal } from "../lib/purchase-list-math";
import {
  itemFormValues,
  parsePriceInput,
  parseQuantityInput,
  type ItemFormValues,
} from "../lib/purchase-list-form";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { currencySymbol } from "@/lib/money-input";

/** The item being edited and the list it belongs to. */
export interface ListItemTarget {
  listId: string;
  item: PurchaseListItem;
}

/** Every field of one item: name, price, quantity, store, link, notes, bought. */
export function PurchaseListItemDialog({
  target,
  onClose,
}: {
  target: ListItemTarget | null;
  onClose: () => void;
}) {
  const t = useTranslations("purchaseLists");
  const tc = useTranslations("common");
  const updateMutation = useUpdatePurchaseListItem();

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<ItemFormValues, unknown, CreatePurchaseListItemInput>({
    resolver: zodResolver(createPurchaseListItemSchema),
  });

  useEffect(() => {
    if (target) reset(itemFormValues(target.item));
  }, [target, reset]);

  const [unitPrice, quantity] = useWatch({ control, name: ["unitPrice", "quantity"] });
  const preview = lineTotal({
    unitPrice: Number.isFinite(unitPrice) ? unitPrice : 0,
    quantity: Number.isFinite(quantity) ? (quantity ?? 1) : 1,
  });

  async function onSubmit(data: CreatePurchaseListItemInput) {
    if (!target) return;
    try {
      // Optimistic: the row behind the dialog updates now; a failure rolls it back.
      await updateMutation.mutateAsync({ listId: target.listId, itemId: target.item.id, data });
    } catch {
      // The global mutation handler already showed the error.
      return;
    }
    toast.success(t("itemUpdated"));
    onClose();
  }

  const field = (name: keyof ItemFormValues) => ({
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `item-${name}-error` : undefined,
  });

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-5 w-5" />
            {t("editItem")}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="item-name">{t("formItemName")}</Label>
            <Input
              id="item-name"
              placeholder={t("formItemNamePlaceholder")}
              {...register("name")}
              {...field("name")}
            />
            <FieldError id="item-name-error" error={errors.name} />
          </div>

          <div className="grid grid-cols-[1fr_6rem] gap-4">
            <div className="space-y-2">
              <Label htmlFor="item-unitPrice">
                {t("formUnitPrice", { currency: currencySymbol() })}
              </Label>
              <Input
                id="item-unitPrice"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                {...register("unitPrice", { setValueAs: parsePriceInput })}
                {...field("unitPrice")}
              />
              <FieldError id="item-unitPrice-error" error={errors.unitPrice} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="item-quantity">{t("formQuantity")}</Label>
              <Input
                id="item-quantity"
                type="number"
                inputMode="numeric"
                step="1"
                min="1"
                max={MAX_LIST_ITEM_QUANTITY}
                {...register("quantity", { setValueAs: parseQuantityInput })}
                {...field("quantity")}
              />
              <FieldError id="item-quantity-error" error={errors.quantity} />
            </div>
          </div>
          <p className="-mt-2 text-right text-xs tabular-nums text-muted-foreground">
            {t("total")}:{" "}
            <span className="font-semibold text-primary">{formatCurrency(preview)}</span>
          </p>

          <div className="space-y-2">
            <Label htmlFor="item-store">{t("formStore")}</Label>
            <Input
              id="item-store"
              placeholder={t("formStorePlaceholder")}
              {...register("store")}
              {...field("store")}
            />
            <FieldError id="item-store-error" error={errors.store} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="item-link">{t("formLink")}</Label>
            <Input
              id="item-link"
              type="url"
              inputMode="url"
              placeholder={t("formLinkPlaceholder")}
              {...register("link")}
              {...field("link")}
            />
            <FieldError id="item-link-error" error={errors.link} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="item-notes">{t("formItemNotes")}</Label>
            <Input
              id="item-notes"
              placeholder={t("formItemNotesPlaceholder")}
              {...register("notes")}
              {...field("notes")}
            />
            <FieldError id="item-notes-error" error={errors.notes} />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <Checkbox {...register("bought")} />
            {t("formBought")}
          </label>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? tc("saving") : tc("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
