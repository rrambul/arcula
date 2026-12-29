import { describe, it, expect } from "vitest";
import { commitmentLevel, TIGHT_PCT } from "./commitment-level";

describe("commitmentLevel", () => {
  it("reads a month with no income as unknown, not as fully committed", () => {
    expect(commitmentLevel(null)).toBe("unknown");
  });

  it("flags nothing below the tight limit", () => {
    expect(commitmentLevel(0)).toBe("open");
    expect(commitmentLevel(TIGHT_PCT - 0.1)).toBe("open");
  });

  it("is tight from the tight limit on", () => {
    expect(commitmentLevel(TIGHT_PCT)).toBe("tight");
    expect(commitmentLevel(214.7)).toBe("tight");
  });
});
