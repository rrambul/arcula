"use client";

import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import {
  createPurchaseListItemSchema,
  MAX_LIST_ITEM_QUANTITY,
  type CreatePurchaseListItemInput,
} from "@arcula/shared-validators";
import { IconLoader2 as Spinner, IconPlus as Plus } from "@tabler/icons-react";
import { useAddPurchaseListItem } from "../api/use-purchase-lists";
import {
  parsePriceInput,
  parseQuantityInput,
  type ItemFormValues,
} from "../lib/purchase-list-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const EMPTY: Partial<ItemFormValues> = { name: "", quantity: 1 };

/**
 * The always-open "add an item" row: name, unit price, quantity, Enter. A blank
 * price is free and a blank quantity is one, so typing a name and pressing Enter
 * is enough. The row clears and takes the next item at once, while the sent one
 * shows as a pending row under the list until the server has it.
 */
export function PurchaseListQuickAdd({
  listId,
  focusOnMount = false,
}: {
  listId: string;
  /** Put the cursor in the name field on arrival: an empty list has nothing else to do first. */
  focusOnMount?: boolean;
}) {
  const t = useTranslations("purchaseLists");
  const addMutation = useAddPurchaseListItem();
  const {
    register,
    handleSubmit,
    reset,
    getValues,
    formState: { errors },
  } = useForm<ItemFormValues, unknown, CreatePurchaseListItemInput>({
    resolver: zodResolver(createPurchaseListItemSchema),
    defaultValues: EMPTY,
  });
  // Our own handle on the name input: `reset` drops RHF's field refs until the
  // next render, so its `setFocus` would find nothing right after a reset.
  const nameInput = useRef<HTMLInputElement | null>(null);
  const nameField = register("name");

  // Only on arrival: a list that gains its first item must not steal focus later.
  const focusOnArrival = useRef(focusOnMount);
  useEffect(() => {
    if (focusOnArrival.current) nameInput.current?.focus();
  }, []);

  async function onSubmit(data: CreatePurchaseListItemInput) {
    const typed = getValues();
    reset(EMPTY);
    nameInput.current?.focus();
    try {
      await addMutation.mutateAsync({ listId, data });
    } catch {
      // The global mutation handler already showed the error. Put the item back
      // to retry, unless the next one is already being typed.
      if (!getValues("name")) reset(typed);
    }
  }

  const errorMessage =
    errors.name?.message ?? errors.unitPrice?.message ?? errors.quantity?.message;

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      aria-label={t("quickAddLabel")}
      className="space-y-1.5 border-b bg-muted/30 px-4 py-3"
    >
      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
        <Input
          aria-label={t("formItemName")}
          placeholder={t("quickAddName")}
          autoComplete="off"
          className="min-w-0 basis-full sm:basis-auto sm:flex-1"
          {...nameField}
          ref={(el) => {
            nameField.ref(el);
            nameInput.current = el;
          }}
          aria-invalid={!!errors.name}
        />
        <Input
          aria-label={t("quickAddPrice")}
          placeholder={t("quickAddPricePlaceholder")}
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0"
          className="min-w-0 flex-1 tabular-nums sm:w-36 sm:flex-none"
          {...register("unitPrice", { setValueAs: parsePriceInput })}
          aria-invalid={!!errors.unitPrice}
        />
        <Input
          aria-label={t("quickAddQuantity")}
          placeholder={t("quickAddQuantity")}
          type="number"
          inputMode="numeric"
          step="1"
          min="1"
          max={MAX_LIST_ITEM_QUANTITY}
          className="w-20 tabular-nums"
          {...register("quantity", { setValueAs: parseQuantityInput })}
          aria-invalid={!!errors.quantity}
        />
        <Button type="submit">
          {addMutation.isPending ? (
            <Spinner
              className="mr-1 h-4 w-4 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
          ) : (
            <Plus className="mr-1 h-4 w-4" />
          )}
          {t("quickAddSubmit")}
        </Button>
      </div>
      {errorMessage ? (
        <p className="text-xs text-destructive" role="alert">
          {errorMessage}
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">{t("quickAddHint")}</p>
      )}
    </form>
  );
}
