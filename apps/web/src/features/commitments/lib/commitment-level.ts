/** Up to this share of income is committed comfortably; the caption states both limits. */
export const HEALTHY_PCT = 30;
/** From this share on, the month is tight. */
export const TIGHT_PCT = 50;

/**
 * How committed a month (or the horizon) is. `unknown` is a month with no
 * income entered: there is nothing to measure against, which is not the same
 * as everything being committed, so it never takes the "tight" colour.
 */
export type CommitmentLevel = "unknown" | "comfortable" | "watch" | "tight";

export function commitmentLevel(pct: number | null): CommitmentLevel {
  if (pct === null) return "unknown";
  if (pct >= TIGHT_PCT) return "tight";
  if (pct >= HEALTHY_PCT) return "watch";
  return "comfortable";
}

/** Text colour per level, on the brand's tokens. */
export const LEVEL_TEXT: Record<CommitmentLevel, string> = {
  unknown: "text-muted-foreground",
  comfortable: "text-positive",
  watch: "text-warning",
  tight: "text-negative",
};

/** Bar colour per level; `unknown` draws a muted striped bar instead. */
export const LEVEL_BAR: Record<Exclude<CommitmentLevel, "unknown">, string> = {
  comfortable: "bg-positive",
  watch: "bg-warning",
  tight: "bg-negative",
};
