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
 * A list row's "⋯" menu: Edit (when the row can be edited here) and Delete.
 * Delete sits one step away instead of as a red bin beside Edit on every row,
 * where a slip of the finger lands on it. The caller keeps its confirmation.
 * Every name carries the row's title, so a screen reader tells the rows apart.
 */
export function RowActionsMenu({
  title,
  onEdit,
  onDelete,
  className,
}: {
  /** The row's name, as shown. */
  title: string;
  /** Leave out when the row is changed somewhere else (a linked row). */
  onEdit?: () => void;
  onDelete: () => void;
  /** Sizing for the trigger, to match the row's other buttons. */
  className?: string;
}) {
  const tc = useTranslations("common");

  return (
    // Not modal: an item opens a dialog, and a modal menu closing under an
    // opening dialog can leave the page locked against the pointer.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn("h-11 w-11 shrink-0 text-muted-foreground sm:h-8 sm:w-8", className)}
          aria-label={tc("actionsFor", { title })}
        >
          <Dots aria-hidden className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {onEdit && (
          <>
            <DropdownMenuItem onSelect={onEdit} aria-label={`${tc("edit")}: ${title}`}>
              <Pencil aria-hidden />
              {tc("edit")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem
          onSelect={onDelete}
          aria-label={`${tc("delete")}: ${title}`}
          className="text-destructive focus:text-destructive"
        >
          <Trash2 aria-hidden />
          {tc("delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
