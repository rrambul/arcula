import type { ElementType } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import { cn } from "@/lib/utils";

export interface StatTileProps {
  icon: ElementType;
  /** Icon chip colors: background + text classes, light and dark. */
  tone: string;
  label: string;
  /** Plain-language explanation shown in an "i" hint next to the label. */
  hint?: string;
  value: string | number;
  /** Small footnote under the value. */
  sub?: string;
  /** Long values (e.g. "R$ 12.345,67") shrink on phones so they fit a half-width tile. */
  shrinkOnPhone?: boolean;
  /** Fixed-width digits, so numbers line up across tiles. */
  tabularNums?: boolean;
  /** Extra classes on the card, e.g. a hover treatment. */
  className?: string;
}

/** A compact "icon + label + number + footnote" stat. */
export function StatTile({
  icon: Icon,
  tone,
  label,
  hint,
  value,
  sub,
  shrinkOnPhone = false,
  tabularNums = false,
  className,
}: StatTileProps) {
  const labelText = <p className="truncate text-xs text-muted-foreground">{label}</p>;

  return (
    <Card className={className}>
      <CardContent className="flex items-center gap-3 p-4">
        <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg", tone)}>
          <Icon aria-hidden className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          {hint ? (
            <div className="flex items-center gap-1">
              {labelText}
              <InfoHint label={label} text={hint} />
            </div>
          ) : (
            labelText
          )}
          {/* The size comes before `leading-tight`: tailwind-merge drops a line
              height that a later `text-*` size overrides. */}
          <p
            className={cn(
              shrinkOnPhone ? "text-base" : "text-lg",
              "font-bold",
              "leading-tight",
              tabularNums && "tabular-nums",
              shrinkOnPhone && "sm:text-lg",
            )}
          >
            {value}
          </p>
          {sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}
        </div>
      </CardContent>
    </Card>
  );
}
