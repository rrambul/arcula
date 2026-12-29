/** Up to this share of income is committed comfortably; the caption states both limits. */
export const HEALTHY_PCT = 30;
/** From this share on, the month is tight. */
export const TIGHT_PCT = 50;

/**
 * How committed a month (or the horizon) is. `unknown` is a month with no
 * income entered: there is nothing to measure against, which is not the same
 * as everything being committed, so it never takes the "tight" colour. Below
 * the tight limit nothing is flagged: the plan status doesn't either, and the
 * caption says where comfortable ends.
 */
export type CommitmentLevel = "unknown" | "open" | "tight";

export function commitmentLevel(pct: number | null): CommitmentLevel {
  if (pct === null) return "unknown";
  return pct >= TIGHT_PCT ? "tight" : "open";
}
