"use client";

import { useTranslations } from "next-intl";
import type { Investment } from "@arcula/shared-types";
import {
  IconCircleCheck as CircleCheck,
  IconClock as Clock,
  IconDots as Dots,
  IconPencil as Pencil,
  IconPlus as Plus,
  IconRefresh as RefreshValue,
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

/** What a position's actions do, wired once by the list and handed to each card or row. */
export interface InvestmentActionHandlers {
  onUpdateValue: (investment: Investment) => void;
  onAddMovement: (investment: Investment) => void;
  onEdit: (investment: Investment) => void;
  onTogglePlanned: (investment: Investment) => void;
  onDelete: (investment: Investment) => void;
  /** The position whose planned/active switch is saving, so only its entry waits. */
  pendingToggleId: string | null;
}

/**
 * A position's "⋯" menu, always visible: a hover-only reveal never shows on a
 * phone. `hideUpdateValue` / `hideTogglePlanned` leave out the action the card
 * already shows as its own button, so no action appears twice.
 */
export function InvestmentActionsMenu({
  investment,
  actions,
  hideUpdateValue = false,
  hideTogglePlanned = false,
}: {
  investment: Investment;
  actions: InvestmentActionHandlers;
  hideUpdateValue?: boolean;
  hideTogglePlanned?: boolean;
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
          className="h-11 w-11 shrink-0 text-muted-foreground sm:h-9 sm:w-9"
          aria-label={t("positionActions", { name: investment.name })}
        >
          <Dots aria-hidden className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {!hideUpdateValue && (
          <DropdownMenuItem onSelect={() => actions.onUpdateValue(investment)}>
            <RefreshValue aria-hidden />
            {t("updateValue")}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => actions.onAddMovement(investment)}>
          <Plus aria-hidden />
          {t("addMovement")}
        </DropdownMenuItem>
        {!hideTogglePlanned && (
          <DropdownMenuItem
            disabled={actions.pendingToggleId === investment.id}
            onSelect={() => actions.onTogglePlanned(investment)}
          >
            {investment.isPlanned ? <CircleCheck aria-hidden /> : <Clock aria-hidden />}
            {investment.isPlanned ? t("confirmInvestment") : t("markPlanned")}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => actions.onEdit(investment)}>
          <Pencil aria-hidden />
          {tc("edit")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => actions.onDelete(investment)}
          className="text-destructive focus:text-destructive"
        >
          <Trash2 aria-hidden />
          {tc("delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
