"use client";

import { useTranslations } from "next-intl";
import type { InstallmentPurchase } from "@arcula/shared-types";
import {
  IconDots as Dots,
  IconListCheck as ListChecks,
  IconPencil as Pencil,
  IconTrash as Trash2,
} from "@tabler/icons-react";
import type { InstallmentPurchaseWithDetails } from "../api/use-installments";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** What a purchase's actions do, wired once by the list and handed to each row or card. */
export interface InstallmentRowActions {
  onEdit: (p: InstallmentPurchase) => void;
  onDelete: (p: InstallmentPurchase) => void;
  onManage: (p: InstallmentPurchaseWithDetails) => void;
  onConfirm: (p: InstallmentPurchaseWithDetails) => void;
}

/**
 * A purchase's "⋯" menu, always visible: the old hover-only reveal drew the
 * buttons at opacity 0 on a phone, where they still took taps. A planned
 * purchase's "Confirm purchase" stays a button of its own beside it (see
 * `ConfirmPurchaseButton`), so it is not in here.
 */
export function InstallmentActionsMenu({
  purchase,
  actions,
}: {
  purchase: InstallmentPurchaseWithDetails;
  actions: InstallmentRowActions;
}) {
  const t = useTranslations("installments");
  const tc = useTranslations("common");
  return (
    // Not modal: an item opens a dialog, and a modal menu closing under an
    // opening dialog can leave the page locked against the pointer.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-11 w-11 shrink-0 text-muted-foreground sm:h-8 sm:w-8"
          aria-label={t("purchaseActions", { title: purchase.title })}
        >
          <Dots aria-hidden className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => actions.onManage(purchase)}>
          <ListChecks aria-hidden />
          {t("manageInstallments")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => actions.onEdit(purchase)}>
          <Pencil aria-hidden />
          {tc("edit")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => actions.onDelete(purchase)}
          className="text-destructive focus:text-destructive"
        >
          <Trash2 aria-hidden />
          {tc("delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
