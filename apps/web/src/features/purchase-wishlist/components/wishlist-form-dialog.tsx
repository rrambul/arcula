"use client";

import { useEffect } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toDateInputValue, todayFormDate } from "@/lib/date-input";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {
  createPurchaseWishlistItemSchema,
  type CreatePurchaseWishlistItemInput,
} from "@arcula/shared-validators";
import type { PurchaseWishlistItem } from "@arcula/shared-types";
import { splitInstallmentAmount } from "@arcula/shared-utils";
import { useTranslations } from "next-intl";
import { useCreateWishlistItem, useUpdateWishlistItem } from "../api/use-purchase-wishlist";
import { TIER_LABEL_KEY, TIER_ORDER } from "@/lib/wishlist-tiers";
import { currencySymbol } from "@/lib/money-input";
import { useFunds } from "@/features/funds";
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
import { FieldError } from "@/components/ui/field-error";
import { IconShoppingBag as ShoppingBag } from "@tabler/icons-react";
import { WishlistPaymentFields, type WishlistFormValues } from "./wishlist-payment-fields";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item?: PurchaseWishlistItem;
}

export function WishlistFormDialog({ open, onOpenChange, item }: Props) {
  const t = useTranslations("wishlist");
  const tc = useTranslations("common");
  const isEditing = !!item;
  // A purchase list's entry: its price follows the list, so it can't be typed here.
  const priceFollowsList = !!item?.purchaseListId;
  const createMutation = useCreateWishlistItem();
  const updateMutation = useUpdateWishlistItem();
  const { data: funds } = useFunds();

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<WishlistFormValues, unknown, CreatePurchaseWishlistItemInput>({
    resolver: zodResolver(createPurchaseWishlistItemSchema),
    defaultValues: {
      title: "",
      description: null,
      price: 0,
      plannedDate: todayFormDate(),
      category: "SHORT_TERM",
      tier: "ESSENTIAL",
      paymentMethod: "",
      installments: 1,
      fundId: "",
    },
  });
  // The live "10x of R$ 120" hint under the installments field.
  const [price, installments = 1] = useWatch({ control, name: ["price", "installments"] });

  useEffect(() => {
    if (open) {
      if (item) {
        reset({
          title: item.title,
          description: item.description,
          price: item.price,
          plannedDate: new Date(item.plannedDate),
          category: item.category,
          tier: item.tier,
          paymentMethod: item.paymentMethod ?? "",
          installments: item.installments,
          fundId: item.fundId ?? "",
        });
      } else {
        reset({
          title: "",
          description: null,
          price: 0,
          plannedDate: todayFormDate(),
          category: "SHORT_TERM",
          tier: "ESSENTIAL",
          paymentMethod: "",
          installments: 1,
          fundId: "",
        });
      }
    }
  }, [open, item, reset]);

  function onSubmit(values: CreatePurchaseWishlistItemInput) {
    // A cleared installments field means one installment. Sent as 1, not left
    // out: an update that leaves it out would keep the item's old count.
    const data = { ...values, installments: values.installments ?? 1 };
    if (isEditing) {
      // Leave a list entry's price out: the list may have changed since the
      // dialog opened, and the API refuses a price that differs from the list.
      const { price, ...rest } = data;
      updateMutation.mutate(
        { id: item.id, data: priceFollowsList ? rest : { ...rest, price } },
        {
          onSuccess: () => {
            toast.success(t("itemUpdated"));
            onOpenChange(false);
          },
        },
      );
    } else {
      createMutation.mutate(data, {
        onSuccess: () => {
          toast.success(t("itemCreated"));
          onOpenChange(false);
        },
      });
    }
  }

  const isPending = isEditing ? updateMutation.isPending : createMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5" />
            {isEditing ? t("editItem") : t("newItem")}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">{t("formTitle")}</Label>
            <Input
              id="title"
              placeholder={t("formTitlePlaceholder")}
              {...register("title")}
              aria-invalid={!!errors.title}
              aria-describedby={errors.title ? "title-error" : undefined}
            />
            <FieldError id="title-error" error={errors.title} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="price">{t("formPrice", { currency: currencySymbol() })}</Label>
              <Input
                id="price"
                type="number"
                step="0.01"
                min="0"
                placeholder={t("formPricePlaceholder")}
                {...register("price", { valueAsNumber: true })}
                // readOnly, not disabled: a disabled field leaves the form value empty.
                readOnly={priceFollowsList}
                className={
                  priceFollowsList ? "cursor-not-allowed bg-muted text-muted-foreground" : undefined
                }
                aria-invalid={!!errors.price}
                aria-describedby={
                  errors.price ? "price-error" : priceFollowsList ? "price-hint" : undefined
                }
              />
              <FieldError id="price-error" error={errors.price} />
              {priceFollowsList && (
                <p id="price-hint" className="text-xs text-muted-foreground">
                  {t("priceFollowsList")}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="plannedDate">{t("formPlannedDate")}</Label>
              <Controller
                name="plannedDate"
                control={control}
                render={({ field }) => (
                  <Input
                    ref={field.ref}
                    id="plannedDate"
                    type="date"
                    name={field.name}
                    value={toDateInputValue(field.value)}
                    onChange={(e) => field.onChange(new Date(e.target.value))}
                    onBlur={field.onBlur}
                    aria-invalid={!!errors.plannedDate}
                    aria-describedby={errors.plannedDate ? "plannedDate-error" : undefined}
                  />
                )}
              />
              <FieldError id="plannedDate-error" error={errors.plannedDate} />
            </div>
          </div>

          <WishlistPaymentFields
            register={register}
            errors={errors}
            installmentAmount={splitInstallmentAmount(price, installments)}
            installments={installments}
          />

          <div className="space-y-2">
            <Label htmlFor="description">{t("formNotes")}</Label>
            <Input
              id="description"
              placeholder={t("formNotesPlaceholder")}
              {...register("description")}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="tier">{t("formCategory")}</Label>
              <Select id="tier" {...register("tier")}>
                {TIER_ORDER.map((tier) => (
                  <option key={tier} value={tier}>
                    {t(TIER_LABEL_KEY[tier])}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-2">
              <Label>{t("formTerm")}</Label>
              <div className="flex gap-4 pt-2">
                <label className="flex items-center gap-2">
                  <input type="radio" value="SHORT_TERM" {...register("category")} defaultChecked />
                  <span className="text-sm">{t("shortTerm")}</span>
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" value="LONG_TERM" {...register("category")} />
                  <span className="text-sm">{t("longTerm")}</span>
                </label>
              </div>
            </div>
          </div>

          {funds && funds.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="fundId">{t("formGoal")}</Label>
              <Select id="fundId" {...register("fundId")}>
                <option value="">{t("noGoal")}</option>
                {funds.map((fund) => (
                  <option key={fund.id} value={fund.id}>
                    {fund.name}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? tc("saving") : isEditing ? tc("save") : t("addItem")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
