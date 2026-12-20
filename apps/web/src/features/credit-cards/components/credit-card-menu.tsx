"use client";

import { useTranslations } from "next-intl";
import { IconDots as Dots, IconPencil as Pencil, IconTrash as Trash2 } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/**
 * A card's "⋯" menu, always visible. Delete sits behind it rather than 8px from
 * edit on the card face, where a slip of the thumb opened the wrong dialog.
 */
export function CreditCardMenu({
  name,
  className,
  onEdit,
  onDelete,
}: {
  name: string;
  /** The button's colours over the card (see `cardPalette().control`). */
  className?: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("creditCards");
  const tc = useTranslations("common");
  return (
    // Not modal: an item opens a dialog, and a modal menu closing under an
    // opening dialog can leave the page locked against the pointer.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn("h-11 w-11 shrink-0 rounded-full sm:h-9 sm:w-9", className)}
          aria-label={t("cardActions", { name })}
        >
          <Dots aria-hidden className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil aria-hidden />
          {tc("edit")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onDelete} className="text-destructive focus:text-destructive">
          <Trash2 aria-hidden />
          {tc("delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
