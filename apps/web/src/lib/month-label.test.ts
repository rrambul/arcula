import { describe, it, expect } from "vitest";
import {
  formatDayMonth,
  formatMonthInline,
  formatMonthLabel,
  formatMonthTick,
} from "./month-label";

describe("formatMonthLabel", () => {
  it("writes the month in the given language with only the first letter uppercased", () => {
    expect(formatMonthLabel("2026-12", "pt-BR")).toBe("Dezembro de 2026");
    expect(formatMonthLabel("2026-12", "en")).toBe("December 2026");
  });

  it("has a short style", () => {
    expect(formatMonthLabel("2027-01", "en", "short")).toBe("Jan 2027");
  });

  it("keeps the 1st of the month in its month", () => {
    expect(formatMonthLabel("2026-01", "pt-BR")).toBe("Janeiro de 2026");
  });

  it("returns the input when it is not a month", () => {
    expect(formatMonthLabel("nope", "pt-BR")).toBe("nope");
  });
});

describe("formatMonthTick", () => {
  it("is the short month name, with the year on January", () => {
    expect(formatMonthTick("2026-12", "pt-BR")).toBe("dez");
    expect(formatMonthTick("2027-01", "pt-BR")).toBe("jan 27");
    expect(formatMonthTick("2027-02", "en")).toBe("Feb");
  });

  it("adds the year when asked (the first tick)", () => {
    expect(formatMonthTick("2026-12", "en", true)).toBe("Dec 26");
  });

  it("returns the input when it is not a month", () => {
    expect(formatMonthTick("x", "en")).toBe("x");
  });
});

describe("formatMonthInline", () => {
  it("keeps the month lowercase in Portuguese, for use mid-sentence", () => {
    expect(formatMonthInline("2026-12", "pt-BR")).toBe("dezembro de 2026");
    expect(formatMonthInline("2026-12", "en")).toBe("December 2026");
  });

  it("drops the year when asked", () => {
    expect(formatMonthInline("2026-12", "pt-BR", false)).toBe("dezembro");
  });

  it("returns anything that is not a month as it came", () => {
    expect(formatMonthInline("nope", "pt-BR")).toBe("nope");
  });
});

describe("formatDayMonth", () => {
  it("shows day and short month in the locale's order", () => {
    expect(formatDayMonth("2026-12-05T00:00:00.000Z", "pt-BR")).toBe("05 dez");
    expect(formatDayMonth("2026-12-05T00:00:00.000Z", "en")).toBe("Dec 05");
  });

  it("reads the stored day in UTC, so the 1st stays the 1st", () => {
    expect(formatDayMonth(new Date("2026-06-01T00:00:00.000Z"), "pt-BR")).toBe("01 jun");
  });

  it("gives an empty string for an invalid date", () => {
    expect(formatDayMonth("not a date", "en")).toBe("");
  });
});
