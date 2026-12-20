"use client";

import { useTranslations } from "next-intl";
import type { CreditCard } from "@arcula/shared-types";
import { formatCurrency } from "@arcula/shared-utils";
import { IconCreditCardFilled } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { FALLBACK_COLOR, cardPalette } from "../lib/card-color";
import { CreditCardMenu } from "./credit-card-menu";

interface CreditCardTileProps {
  card: CreditCard;
  onEdit: (card: CreditCard) => void;
  onDelete: (card: CreditCard) => void;
}

/**
 * A credit card in its own colour: its name, limit and billing days. Card-shaped
 * from sm; on a phone it is a compact block, so three cards fit one screen.
 */
export function CreditCardTile({ card, onEdit, onDelete }: CreditCardTileProps) {
  const t = useTranslations("creditCards");
  const { isLight, gradient, ink, inkSoft, inkFaint, control, band } = cardPalette(card.color);

  return (
    <div
      className={cn(
        "relative flex flex-col justify-end gap-4 overflow-hidden rounded-2xl p-4 shadow-md ring-1 ring-black/10 sm:aspect-[1.586/1] sm:justify-between sm:p-5",
        ink,
      )}
      style={{ backgroundColor: card.color ?? FALLBACK_COLOR, backgroundImage: gradient }}
    >
      {/* Decorative sheen + depth */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full bg-white/15 blur-2xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-black/10 blur-2xl"
      />
      <IconCreditCardFilled
        aria-hidden
        className={cn(
          "pointer-events-none absolute -bottom-6 -right-4 h-32 w-32 rotate-12",
          isLight ? "text-black/[0.06]" : "text-white/[0.08]",
        )}
      />

      <span
        aria-hidden
        className="relative hidden h-7 w-10 rounded-md bg-gradient-to-br from-amber-200 via-yellow-300 to-amber-500 shadow-sm ring-1 ring-amber-600/30 sm:block"
      />

      <div className="absolute right-2 top-2 z-10 sm:right-3 sm:top-3">
        <CreditCardMenu
          name={card.name}
          className={control}
          onEdit={() => onEdit(card)}
          onDelete={() => onDelete(card)}
        />
      </div>

      {/* Identity, limit and billing days; on a band when the colour is too
          mid-toned for either ink to reach 4.5:1 on its own. */}
      <div
        className={cn(
          "relative space-y-3",
          // On a phone the text fills the tile, so the band does too.
          band && cn(band, "-m-4 p-4 sm:-mx-5 sm:-mb-5 sm:mt-0 sm:px-5 sm:pb-5 sm:pt-3"),
        )}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 pr-12 sm:pr-0">
            <p
              className={cn("truncate text-lg font-semibold leading-tight tracking-tight", ink)}
              title={card.name}
            >
              {card.name}
            </p>
            {card.brand && (
              <p className={cn("truncate text-xs font-medium uppercase tracking-wider", inkFaint)}>
                {card.brand}
              </p>
            )}
          </div>
          <div className="shrink-0 sm:text-right">
            <p className={cn("text-xs font-medium", inkFaint)}>{t("limit")}</p>
            <p className={cn("text-base font-semibold tabular-nums", ink)}>
              {formatCurrency(card.creditLimit)}
            </p>
          </div>
        </div>
        <p
          className={cn(
            "flex flex-wrap items-center gap-x-2 border-t pt-2.5 text-xs",
            isLight ? "border-black/15" : "border-white/20",
            inkSoft,
          )}
        >
          <span>{t("tileClosingDay", { day: card.closingDay })}</span>
          <span aria-hidden className={inkFaint}>
            ·
          </span>
          <span>{t("tileDueDay", { day: card.dueDay })}</span>
        </p>
      </div>
    </div>
  );
}
