import { limitBarSplit } from "@/lib/limit-bar";
import { cn } from "@/lib/utils";

interface LimitBarProps {
  value: number;
  limit: number;
  /** What the money is, which sets the bar's colour as in every other chart. */
  tone: "expense" | "investment";
}

const TONE_CLASS: Record<LimitBarProps["tone"], string> = {
  expense: "bg-series-expense",
  investment: "bg-series-investment",
};

/**
 * An amount against its limit. The bar keeps the colour of the money it counts,
 * and only the part past the limit is red. Decorative: the row it sits in states
 * the same figures in text.
 */
export function LimitBar({ value, limit, tone }: LimitBarProps) {
  const { within, over } = limitBarSplit(value, limit);
  return (
    <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted">
      {within > 0 && (
        <div
          className={cn(TONE_CLASS[tone], over === 0 && "rounded-r-full")}
          style={{ width: `${within}%` }}
        />
      )}
      {over > 0 && <div className="bg-negative" style={{ width: `${over}%` }} />}
    </div>
  );
}
