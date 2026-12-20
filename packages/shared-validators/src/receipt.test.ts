import { describe, it, expect } from "vitest";
import { scanReceiptSchema } from "./receipt";

describe("scanReceiptSchema", () => {
  const valid = { image: "base64data", mediaType: "image/jpeg" as const };

  it("accepts valid input", () => {
    expect(scanReceiptSchema.parse(valid)).toEqual(valid);
  });

  it("accepts each allowed media type", () => {
    for (const mediaType of ["image/jpeg", "image/png", "image/webp", "image/gif"] as const) {
      expect(scanReceiptSchema.parse({ ...valid, mediaType }).mediaType).toBe(mediaType);
    }
  });

  it("rejects empty image data", () => {
    expect(() => scanReceiptSchema.parse({ ...valid, image: "" })).toThrow();
  });

  it("rejects an unsupported media type", () => {
    expect(() => scanReceiptSchema.parse({ ...valid, mediaType: "image/bmp" })).toThrow();
  });
});
