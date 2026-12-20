import { BadRequestException } from "@nestjs/common";
import { RecurrenceFrequency } from "@arcula/shared-types";
import { addMonths } from "@arcula/shared-utils";
import { recurrenceDates, recurrenceStep } from "./recurrence";

const iso = (dates: Date[]) => dates.map((d) => d.toISOString().slice(0, 10));

describe("recurrenceStep", () => {
  it("steps monthly series by one month, up to 120 copies", () => {
    expect(recurrenceStep(RecurrenceFrequency.MONTHLY)).toEqual({ stepMonths: 1, maxCopies: 120 });
  });

  it("steps yearly series by twelve months, up to 30 copies", () => {
    expect(recurrenceStep(RecurrenceFrequency.YEARLY)).toEqual({ stepMonths: 12, maxCopies: 30 });
  });
});

describe("recurrenceDates", () => {
  const monthly = (start: string, end: string) => ({
    start: new Date(start),
    end: new Date(end),
    frequency: RecurrenceFrequency.MONTHLY,
  });

  it("includes the base date itself from period 0", () => {
    expect(iso(recurrenceDates(monthly("2026-04-01", "2026-06-01"), { fromPeriod: 0 }))).toEqual([
      "2026-04-01",
      "2026-05-01",
      "2026-06-01",
    ]);
  });

  it("starts after the base date from period 1", () => {
    expect(iso(recurrenceDates(monthly("2026-04-01", "2026-06-01"), { fromPeriod: 1 }))).toEqual([
      "2026-05-01",
      "2026-06-01",
    ]);
  });

  it("returns nothing when the end comes before the first period", () => {
    expect(recurrenceDates(monthly("2026-04-01", "2026-04-15"), { fromPeriod: 1 })).toEqual([]);
  });

  it("steps a yearly series by year", () => {
    const dates = recurrenceDates(
      {
        start: new Date("2026-04-01"),
        end: new Date("2028-04-01"),
        frequency: RecurrenceFrequency.YEARLY,
      },
      { fromPeriod: 1 },
    );
    expect(iso(dates)).toEqual(["2027-04-01", "2028-04-01"]);
  });

  it("clamps the day to the end of shorter months without drifting later", () => {
    const dates = recurrenceDates(monthly("2026-01-31T12:00:00Z", "2026-04-30T12:00:00Z"), {
      fromPeriod: 0,
    });
    expect(iso(dates)).toEqual(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
  });

  it("skips the months the series already covers", () => {
    const dates = recurrenceDates(monthly("2026-04-01", "2026-07-01"), {
      fromPeriod: 1,
      coveredMonths: new Set(["2026-04", "2026-05"]),
    });
    expect(iso(dates)).toEqual(["2026-06-01", "2026-07-01"]);
  });

  it("allows exactly maxCopies periods including the base", () => {
    // 2026-04 .. 2036-03 is 120 months.
    expect(recurrenceDates(monthly("2026-04-01", "2036-03-01"), { fromPeriod: 0 })).toHaveLength(
      120,
    );
  });

  it("throws once the window holds more periods than the limit", () => {
    expect(() => recurrenceDates(monthly("2026-04-01", "2036-04-01"), { fromPeriod: 0 })).toThrow(
      BadRequestException,
    );
    expect(() => recurrenceDates(monthly("2026-04-01", "2036-04-01"), { fromPeriod: 0 })).toThrow(
      /limited to 120/,
    );
  });

  it("counts covered periods toward the limit", () => {
    const covered = new Set(
      Array.from({ length: 119 }, (_, i) => `2026-${String(i + 1).padStart(2, "0")}`),
    );
    expect(() =>
      recurrenceDates(monthly("2026-04-01", "2036-04-01"), {
        fromPeriod: 1,
        coveredMonths: covered,
      }),
    ).toThrow(BadRequestException);
  });

  it("applies the same limit when extending a series from period 1", () => {
    // The base row is period 0, so 119 copies complete a 120-row series…
    expect(recurrenceDates(monthly("2026-04-01", "2036-03-01"), { fromPeriod: 1 })).toHaveLength(
      119,
    );
    // …and a 120th copy would be the 121st row.
    expect(() => recurrenceDates(monthly("2026-04-01", "2036-04-01"), { fromPeriod: 1 })).toThrow(
      /limited to 120/,
    );
  });

  it("caps the whole series when it is extended from a row in its middle", () => {
    // A full 120-row series Jan 2026–Dec 2035, extended from its Jan 2030 row.
    const start = new Date("2026-01-15T00:00:00.000Z");
    const covered = new Set<string>();
    for (let i = 0; i < 120; i++) covered.add(addMonths(start, i).toISOString().slice(0, 7));
    expect(() =>
      recurrenceDates(
        {
          start: new Date("2030-01-15T00:00:00.000Z"),
          end: new Date("2039-12-31T00:00:00.000Z"),
          frequency: RecurrenceFrequency.MONTHLY,
        },
        { fromPeriod: 1, coveredMonths: covered, existingRows: 120 },
      ),
    ).toThrow(BadRequestException);
  });

  it("allows extending a series up to the cap counting the rows it already holds", () => {
    const dates = recurrenceDates(
      {
        start: new Date("2026-01-15T00:00:00.000Z"),
        end: new Date("2026-03-31T00:00:00.000Z"),
        frequency: RecurrenceFrequency.MONTHLY,
      },
      { fromPeriod: 1, existingRows: 118 },
    );
    expect(dates).toHaveLength(2);
    expect(() =>
      recurrenceDates(
        {
          start: new Date("2026-01-15T00:00:00.000Z"),
          end: new Date("2026-04-30T00:00:00.000Z"),
          frequency: RecurrenceFrequency.MONTHLY,
        },
        { fromPeriod: 1, existingRows: 118 },
      ),
    ).toThrow(BadRequestException);
  });
});
