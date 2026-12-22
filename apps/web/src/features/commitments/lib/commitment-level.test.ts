import { describe, it, expect } from "vitest";
import { commitmentLevel, HEALTHY_PCT, TIGHT_PCT } from "./commitment-level";

describe("commitmentLevel", () => {
  it("reads a month with no income as unknown, not as fully committed", () => {
    expect(commitmentLevel(null)).toBe("unknown");
  });

  it("is comfortable below the healthy limit", () => {
    expect(commitmentLevel(0)).toBe("comfortable");
    expect(commitmentLevel(HEALTHY_PCT - 0.1)).toBe("comfortable");
  });

  it("asks for a look from the healthy limit up to the tight one", () => {
    expect(commitmentLevel(HEALTHY_PCT)).toBe("watch");
    expect(commitmentLevel(TIGHT_PCT - 0.1)).toBe("watch");
  });

  it("is tight from the tight limit on", () => {
    expect(commitmentLevel(TIGHT_PCT)).toBe("tight");
    expect(commitmentLevel(214.7)).toBe("tight");
  });
});
