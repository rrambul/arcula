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

/** A goal card's "⋯" menu, always visible (a hover-only reveal never shows on a phone). */
export function FundCardMenu({
  name,
  onEdit,
  onDelete,
}: {
  name: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("funds");
  const tc = useTranslations("common");
  return (
    // Not modal: an item opens a dialog, and a modal menu closing under an
    // opening dialog can leave the page locked against the pointer.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="-mr-2 -mt-1 h-11 w-11 shrink-0 text-muted-foreground sm:h-9 sm:w-9"
          aria-label={t("fundActions", { name })}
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
