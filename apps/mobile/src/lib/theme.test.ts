import { describe, expect, it } from "vitest";
import { darkColors, lightColors, resolveColors } from "./theme";

describe("resolveColors", () => {
  it("follows the system scheme when preference is 'system'", () => {
    expect(resolveColors("system", "dark")).toBe(darkColors);
    expect(resolveColors("system", "light")).toBe(lightColors);
    expect(resolveColors("system", null)).toBe(lightColors);
  });

  it("honors an explicit light/dark preference over the system scheme", () => {
    expect(resolveColors("dark", "light")).toBe(darkColors);
    expect(resolveColors("light", "dark")).toBe(lightColors);
  });
});
