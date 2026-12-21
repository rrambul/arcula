const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Date helpers for the statement query. The cycle itself is the card's rule:
 * `CreditCardEntity.statementCycle`.
 */

/** The last instant of a UTC calendar day: the inclusive upper bound of a date range. */
export function endOfUtcDay(date: Date): Date {
  return new Date(date.getTime() + DAY_MS - 1);
}

/** A UTC calendar date as `YYYY-MM-DD`. */
export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
