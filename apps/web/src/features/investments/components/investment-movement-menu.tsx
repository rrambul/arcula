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

/** A movement row's "⋯" menu: edit, delete (which asks first). */
export function InvestmentMovementMenu({
  typeLabel,
  dateLabel,
  onEdit,
  onDelete,
}: {
  /** The row's type and date as shown, to tell the rows' menus apart to a screen reader. */
  typeLabel: string;
  dateLabel: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("investments");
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
          aria-label={t("movementActions", { type: typeLabel, date: dateLabel })}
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
          {t("deleteMovement")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
