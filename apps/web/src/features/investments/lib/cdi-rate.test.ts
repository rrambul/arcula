import { describe, it, expect } from "vitest";
import { cdiRateStatus, parseBcbDate } from "./cdi-rate";

describe("cdiRateStatus", () => {
  it("is built in for the API's built-in rate", () => {
    expect(cdiRateStatus({ rateDate: "fallback", isLive: false })).toEqual({ kind: "builtIn" });
  });

  it("is live for a rate the Banco Central published now", () => {
    expect(cdiRateStatus({ rateDate: "01/06/2026", isLive: true })).toEqual({ kind: "live" });
  });

  it("is stale for an earlier rate served again after a failed lookup", () => {
    expect(cdiRateStatus({ rateDate: "01/06/2026", isLive: false })).toEqual({
      kind: "stale",
      publishedOn: new Date(Date.UTC(2026, 5, 1)),
      rawDate: "01/06/2026",
    });
  });

  it("keeps the raw date of a stale rate whose date does not parse", () => {
    expect(cdiRateStatus({ rateDate: "2026-06-01", isLive: false })).toEqual({
      kind: "stale",
      publishedOn: null,
      rawDate: "2026-06-01",
    });
  });
});

describe("parseBcbDate", () => {
  it("reads dd/mm/yyyy as a UTC date", () => {
    expect(parseBcbDate("23/12/2026")?.toISOString()).toBe("2026-12-23T00:00:00.000Z");
  });

  it.each(["2026-12-23", "31/02/2026", "1/6/2026", ""])("refuses %j", (raw) => {
    expect(parseBcbDate(raw)).toBeNull();
  });
});
