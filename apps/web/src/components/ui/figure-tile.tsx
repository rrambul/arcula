import type { ReactNode } from "react";
import { formatCurrency } from "@arcula/shared-utils";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { InfoHint } from "@/components/ui/info-hint";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const VARIANTS = {
  /** A short strip tile: small label, lg/xl value. */
  compact: {
    content: "px-4 py-3",
    label: "text-xs text-muted-foreground",
    value: "text-lg font-semibold tabular-nums sm:text-xl",
  },
  /**
   * Compact on a phone, a headline from sm: three of these fit one row of a
   * 390px screen ("R$ 19.900,00" in a third of it), and read as display tiles
   * on a wider one.
   */
  strip: {
    content: "px-3 py-2.5 sm:p-4",
    label: "text-xs text-muted-foreground sm:font-medium",
    value:
      "mt-0.5 text-sm font-semibold tabular-nums sm:font-display sm:mt-1 sm:text-2xl sm:font-bold",
  },
  /** A headline tile: display face, 2xl value. */
  display: {
    content: "p-4",
    label: "text-xs font-medium text-muted-foreground",
    value: "font-display mt-1 text-2xl font-bold tabular-nums",
  },
};

export interface FigureTileProps {
  variant?: keyof typeof VARIANTS;
  label: string;
  /** A plain-language explanation of the label, behind an "i" beside it. */
  hint?: string;
  /** Shown as currency, unless `format` says otherwise. */
  value: number;
  /** How to print the value, e.g. a plain count. Defaults to currency. */
  format?: (value: number) => string;
  /** Extra value classes, e.g. a red/green color. */
  tone?: string;
  /** Extra classes on the card, e.g. an accent gradient. */
  className?: string;
  /** A footnote under the value. */
  children?: ReactNode;
  /** Count from the old figure to a new one when the value changes. */
  animate?: boolean;
}

/** A "label over a currency figure" tile without an icon (see StatTile for the icon kind). */
export function FigureTile({
  variant = "compact",
  label,
  hint,
  value,
  format = formatCurrency,
  tone,
  className,
  children,
  animate = false,
}: FigureTileProps) {
  const classes = VARIANTS[variant];
  return (
    <Card className={className}>
      <CardContent className={classes.content}>
        {hint ? (
          <div className="flex items-start gap-1">
            <p className={classes.label}>{label}</p>
            <InfoHint text={hint} label={label} className="mt-px" />
          </div>
        ) : (
          <p className={classes.label}>{label}</p>
        )}
        <p className={cn(classes.value, tone)}>
          {animate ? <AnimatedNumber value={value} format={format} /> : format(value)}
        </p>
        {children}
      </CardContent>
    </Card>
  );
}
