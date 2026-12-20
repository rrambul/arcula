"use client";

import { useTranslations } from "next-intl";
import type { FundContribution } from "@arcula/shared-types";
import {
  IconClock as Clock,
  IconDots as Dots,
  IconPencil as Pencil,
  IconTrash as Trash2,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** A contribution row's "⋯" menu: back to planned (confirmed rows only), edit, delete. */
export function FundContributionMenu({
  contribution,
  dateLabel,
  isTogglePending,
  onMarkPlanned,
  onEdit,
  onDelete,
}: {
  contribution: FundContribution;
  /** The row's date as shown, to tell the rows' menus apart to a screen reader. */
  dateLabel: string;
  isTogglePending: boolean;
  onMarkPlanned: () => void;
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
          className="h-11 w-11 shrink-0 text-muted-foreground sm:h-8 sm:w-8"
          aria-label={t("contributionActions", { date: dateLabel })}
        >
          <Dots aria-hidden className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {!contribution.isPlanned && (
          <DropdownMenuItem disabled={isTogglePending} onSelect={onMarkPlanned}>
            <Clock aria-hidden />
            {t("markAsPlanned")}
          </DropdownMenuItem>
        )}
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
