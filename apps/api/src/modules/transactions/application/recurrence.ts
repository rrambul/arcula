import { BadRequestException } from "@nestjs/common";
import { RecurrenceFrequency } from "@arcula/shared-types";
import { addMonths, toUtcMonth } from "@arcula/shared-utils";

/** How far one recurring series may reach: ten years of months, thirty years. */
const MAX_COPIES: Record<RecurrenceFrequency, number> = {
  [RecurrenceFrequency.MONTHLY]: 120,
  [RecurrenceFrequency.YEARLY]: 30,
};

export function recurrenceStep(frequency: RecurrenceFrequency): {
  stepMonths: number;
  maxCopies: number;
} {
  return {
    stepMonths: frequency === RecurrenceFrequency.YEARLY ? 12 : 1,
    maxCopies: MAX_COPIES[frequency],
  };
}

export interface RecurrenceWindow {
  /** The base row's date: period n falls n steps after it. */
  start: Date;
  /** The last date a period may fall on, inclusive. */
  end: Date;
  frequency: RecurrenceFrequency;
}

export interface RecurrenceFillOptions {
  /** The first period to emit: 0 is the base row's own date, 1 the first copy after it. */
  fromPeriod: 0 | 1;
  /**
   * Months (UTC `YYYY-MM`) the series already holds. They are skipped, but
   * still take up their period, so a filled series can't outgrow the limit.
   */
  coveredMonths?: ReadonlySet<string>;
  /**
   * Rows the series already holds, the base row included (0 for a new series).
   * Extending from a row in the middle of a series counts its periods from
   * that row, so the cap is also checked against this total.
   */
  existingRows?: number;
}

/**
 * The dates of the periods a recurring series needs between `start` and
 * `end`, one step apart; a day the target month lacks clamps to its last day.
 * A series holds at most the frequency's maxCopies rows, the base row (period
 * 0) included, whether it is being created or extended: this throws when the
 * window reaches past that.
 */
export function recurrenceDates(window: RecurrenceWindow, options: RecurrenceFillOptions): Date[] {
  const { stepMonths, maxCopies } = recurrenceStep(window.frequency);
  const dates: Date[] = [];
  for (let period = options.fromPeriod; ; period++) {
    const date = addMonths(window.start, period * stepMonths);
    if (date > window.end) break;
    if (period >= maxCopies) {
      throw new BadRequestException(
        `Recurring transactions are limited to ${maxCopies} occurrences`,
      );
    }
    if (options.coveredMonths?.has(toUtcMonth(date))) continue;
    dates.push(date);
  }
  if ((options.existingRows ?? 0) + dates.length > maxCopies) {
    throw new BadRequestException(`Recurring transactions are limited to ${maxCopies} occurrences`);
  }
  return dates;
}
