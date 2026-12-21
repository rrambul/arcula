import { endOfUtcDay, toIsoDate } from "./statement-cycle";

describe("endOfUtcDay", () => {
  it("is the last millisecond of the same UTC day", () => {
    expect(endOfUtcDay(new Date("2026-06-05T00:00:00.000Z")).toISOString()).toBe(
      "2026-06-05T23:59:59.999Z",
    );
  });
});

describe("toIsoDate", () => {
  it("formats the UTC calendar date", () => {
    expect(toIsoDate(new Date("2026-06-05T00:00:00.000Z"))).toBe("2026-06-05");
  });
});
