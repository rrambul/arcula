import { describe, it, expect } from "vitest";
import { connectGoogleDriveSchema, updateGoogleDriveSchema } from "./google-drive";

describe("connectGoogleDriveSchema", () => {
  it("accepts a code and a state", () => {
    expect(connectGoogleDriveSchema.parse({ code: "4/abc", state: "s" })).toEqual({
      code: "4/abc",
      state: "s",
    });
  });

  it("rejects an empty or missing code or state", () => {
    expect(() => connectGoogleDriveSchema.parse({ code: "", state: "s" })).toThrow();
    expect(() => connectGoogleDriveSchema.parse({ code: "c" })).toThrow();
  });

  it("rejects an oversized value", () => {
    expect(() => connectGoogleDriveSchema.parse({ code: "x".repeat(2049), state: "s" })).toThrow();
  });
});

describe("updateGoogleDriveSchema", () => {
  it("accepts autoSync", () => {
    expect(updateGoogleDriveSchema.parse({ autoSync: false })).toEqual({ autoSync: false });
  });

  it("rejects a non-boolean or a missing autoSync", () => {
    expect(() => updateGoogleDriveSchema.parse({ autoSync: "yes" })).toThrow();
    expect(() => updateGoogleDriveSchema.parse({})).toThrow();
  });
});
