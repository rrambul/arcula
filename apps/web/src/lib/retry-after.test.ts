import { describe, it, expect } from "vitest";
import { retryAfterMs } from "./retry-after";

describe("retryAfterMs", () => {
  it("reads whole seconds", () => {
    expect(retryAfterMs("2")).toBe(2_000);
    expect(retryAfterMs(" 0 ")).toBe(0);
  });

  it("reads an HTTP date as the time left until it", () => {
    const now = Date.parse("2026-12-23T12:00:00Z");
    expect(retryAfterMs("Wed, 23 Dec 2026 12:00:05 GMT", now)).toBe(5_000);
    expect(retryAfterMs("Wed, 23 Dec 2026 11:59:00 GMT", now)).toBe(0);
  });

  it("is 0 for a missing or unreadable header", () => {
    expect(retryAfterMs(null)).toBe(0);
    expect(retryAfterMs("")).toBe(0);
    expect(retryAfterMs("soon")).toBe(0);
    expect(retryAfterMs("-3")).toBe(0);
    expect(retryAfterMs("1.5")).toBe(0);
  });
});
