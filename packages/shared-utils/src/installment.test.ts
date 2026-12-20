import { describe, it, expect } from "vitest";
import {
  distributeInstallments,
  buildInstallmentSchedule,
  installmentPreview,
  splitInstallmentAmount,
} from "./installment";

describe("distributeInstallments", () => {
  it("distributes evenly when amount divides perfectly", () => {
    const result = distributeInstallments(300, 3);

    expect(result).toEqual([100, 100, 100]);
  });

  it("puts remainder in last installment", () => {
    const result = distributeInstallments(100, 3);

    expect(result).toEqual([33.33, 33.33, 33.34]);
  });

  it("handles single installment", () => {
    const result = distributeInstallments(100, 1);

    expect(result).toEqual([100]);
  });

  it("handles two installments with odd amount", () => {
    const result = distributeInstallments(99.99, 2);

    expect(result).toEqual([49.99, 50]);
  });

  it("distributes large amount across many installments", () => {
    const result = distributeInstallments(1000, 12);

    expect(result).toHaveLength(12);
    expect(result.slice(0, 11)).toEqual(Array(11).fill(83.33));
    expect(result[11]).toBe(83.37);
  });

  it("sum of installments equals original amount", () => {
    const total = 1234.56;
    const result = distributeInstallments(total, 7);

    const sum = result.reduce((acc, val) => acc + val, 0);
    expect(sum).toBeCloseTo(total, 2);
  });

  it("handles very small amounts", () => {
    const result = distributeInstallments(0.1, 3);

    expect(result).toEqual([0.03, 0.03, 0.04]);
  });

  it("handles fractional cents correctly", () => {
    const result = distributeInstallments(10.01, 3);

    expect(result).toEqual([3.33, 3.33, 3.35]);
  });

  it("all installments are non-negative", () => {
    const result = distributeInstallments(100, 5);

    result.forEach((amount) => {
      expect(amount).toBeGreaterThanOrEqual(0);
    });
  });

  it("distributes zero amount", () => {
    const result = distributeInstallments(0, 3);

    expect(result).toEqual([0, 0, 0]);
  });
});

describe("buildInstallmentSchedule", () => {
  it("splits evenly and advances one UTC month per installment", () => {
    const schedule = buildInstallmentSchedule(300, 3, new Date(Date.UTC(2026, 0, 15)));

    expect(schedule.map((s) => s.amount)).toEqual([100, 100, 100]);
    expect(schedule.map((s) => s.number)).toEqual([1, 2, 3]);
    expect(schedule.map((s) => s.date.toISOString().slice(0, 10))).toEqual([
      "2026-01-15",
      "2026-02-15",
      "2026-03-15",
    ]);
  });

  it("absorbs the rounding remainder in the last installment", () => {
    const schedule = buildInstallmentSchedule(100, 3, new Date(Date.UTC(2026, 0, 1)));

    expect(schedule.map((s) => s.amount)).toEqual([33.33, 33.33, 33.34]);
  });

  it("clamps a 29th-31st start to the end of shorter months instead of skipping them", () => {
    const schedule = buildInstallmentSchedule(300, 3, new Date(Date.UTC(2026, 0, 31)));

    expect(schedule.map((s) => s.date.toISOString().slice(0, 10))).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
    ]);
  });

  it("keeps the original day once a month long enough comes back", () => {
    const schedule = buildInstallmentSchedule(400, 4, new Date(Date.UTC(2027, 11, 30)));

    expect(schedule.map((s) => s.date.toISOString().slice(0, 10))).toEqual([
      "2027-12-30",
      "2028-01-30",
      "2028-02-29",
      "2028-03-30",
    ]);
  });

  it("rolls over the year boundary", () => {
    const schedule = buildInstallmentSchedule(200, 3, new Date(Date.UTC(2025, 10, 15)));

    expect(schedule.map((s) => s.date.toISOString().slice(0, 10))).toEqual([
      "2025-11-15",
      "2025-12-15",
      "2026-01-15",
    ]);
  });
});

describe("installmentPreview", () => {
  it("divides the total across the installments, rounded to cents", () => {
    expect(installmentPreview(1000, 3, new Date("2026-01-15")).installmentAmount).toBe(333.33);
  });

  it("shows the last parcela when it absorbs a rounding remainder, exactly as the API will generate it", () => {
    // Each parcela is total/n rounded to cents; the last one takes the difference, up or down.
    expect(installmentPreview(1000, 3, new Date("2026-01-15"))).toMatchObject({
      installmentAmount: 333.33,
      lastInstallmentAmount: 333.34,
    });
    expect(installmentPreview(200, 3, new Date("2026-01-15"))).toMatchObject({
      installmentAmount: 66.67,
      lastInstallmentAmount: 66.66,
    });
    expect(installmentPreview(1200, 3, new Date("2026-01-15"))).toMatchObject({
      installmentAmount: 400,
      lastInstallmentAmount: 400,
    });
  });

  it("matches the schedule the API builds for the purchase", () => {
    const schedule = buildInstallmentSchedule(1000, 3, new Date("2026-01-15"));
    const preview = installmentPreview(1000, 3, new Date("2026-01-15"));
    expect(preview.installmentAmount).toBe(schedule[0]!.amount);
    expect(preview.lastInstallmentAmount).toBe(schedule[2]!.amount);
  });

  it("shows 0 until the form has a positive total and at least one installment", () => {
    expect(installmentPreview(0, 3, new Date("2026-01-15"))).toMatchObject({
      installmentAmount: 0,
      lastInstallmentAmount: 0,
    });
    expect(installmentPreview(100, 0, new Date("2026-01-15"))).toMatchObject({
      installmentAmount: 0,
      lastInstallmentAmount: 0,
    });
  });

  it("puts the last installment numInstallments - 1 months after the first, in UTC", () => {
    const { lastDate } = installmentPreview(1200, 3, new Date("2026-01-15"));
    expect(lastDate?.toISOString().slice(0, 10)).toBe("2026-03-15");
  });

  it("clamps the last installment to the end of a shorter month, like the parcelas", () => {
    expect(
      installmentPreview(1200, 2, new Date("2026-01-31")).lastDate?.toISOString().slice(0, 10),
    ).toBe("2026-02-28");
    expect(
      installmentPreview(1200, 3, new Date("2026-01-31")).lastDate?.toISOString().slice(0, 10),
    ).toBe("2026-03-31");
  });

  it("keeps a first-of-month date on the 1st whatever the browser's timezone", () => {
    expect(
      installmentPreview(1200, 2, new Date("2026-03-01")).lastDate?.toISOString().slice(0, 10),
    ).toBe("2026-04-01");
  });

  it("has no last date without a usable first date or installment count", () => {
    expect(installmentPreview(1200, 3, null).lastDate).toBeNull();
    expect(installmentPreview(1200, 3, new Date("nope")).lastDate).toBeNull();
    expect(installmentPreview(1200, 0, new Date("2026-01-15")).lastDate).toBeNull();
  });
});

describe("splitInstallmentAmount", () => {
  it("gives what each installment of a split price costs", () => {
    expect(splitInstallmentAmount(1200, 10)).toBe(120);
    expect(splitInstallmentAmount(100, 3)).toBe(33.33);
  });

  it("is null when the price is paid in one go", () => {
    expect(splitInstallmentAmount(1200, 1)).toBeNull();
    expect(splitInstallmentAmount(1200, 0)).toBeNull();
  });

  it("is null without a price or with a count that is not a whole number", () => {
    expect(splitInstallmentAmount(0, 10)).toBeNull();
    expect(splitInstallmentAmount(Number.NaN, 10)).toBeNull();
    expect(splitInstallmentAmount(1200, 2.5)).toBeNull();
    expect(splitInstallmentAmount(1200, Number.NaN)).toBeNull();
  });
});
