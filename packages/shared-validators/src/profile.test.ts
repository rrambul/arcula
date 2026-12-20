import { describe, it, expect } from "vitest";
import { updateProfileSchema } from "./profile";

describe("updateProfileSchema", () => {
  it("accepts valid input", () => {
    expect(updateProfileSchema.parse({ displayName: "John", currency: "BRL" })).toMatchObject({
      displayName: "John",
      currency: "BRL",
    });
  });

  it("accepts empty object", () => {
    expect(updateProfileSchema.parse({})).toEqual({});
  });

  it("rejects currency not exactly 3 chars", () => {
    expect(() => updateProfileSchema.parse({ currency: "BR" })).toThrow();
    expect(() => updateProfileSchema.parse({ currency: "BRLX" })).toThrow();
  });

  it("accepts 3-char currency", () => {
    expect(updateProfileSchema.parse({ currency: "USD" }).currency).toBe("USD");
  });

  it("rejects empty displayName", () => {
    expect(() => updateProfileSchema.parse({ displayName: "" })).toThrow();
  });

  it("coerces an onboardedAt date", () => {
    const iso = "2026-06-10T00:00:00.000Z";
    expect(updateProfileSchema.parse({ onboardedAt: iso }).onboardedAt).toEqual(new Date(iso));
  });
});
