import { describe, it, expect } from "vitest";
import { createFeedbackSchema } from "./feedback";
import { FeedbackType } from "@arcula/shared-types";

describe("createFeedbackSchema", () => {
  const valid = { type: FeedbackType.FEEDBACK, message: "Great app!" };

  it("accepts valid input", () => {
    expect(createFeedbackSchema.parse(valid)).toMatchObject(valid);
  });

  it("accepts optional context fields", () => {
    const input = {
      ...valid,
      type: FeedbackType.BUG,
      pageUrl: "/transactions",
      appVersion: "0.2.9-beta.1",
      userAgent: "Mozilla/5.0",
    };
    expect(createFeedbackSchema.parse(input)).toMatchObject(input);
  });

  it("trims whitespace from the message", () => {
    const result = createFeedbackSchema.parse({ ...valid, message: "  hello  " });
    expect(result.message).toBe("hello");
  });

  it("rejects an empty message", () => {
    expect(() => createFeedbackSchema.parse({ ...valid, message: "" })).toThrow(
      /message is required/i,
    );
  });

  it("rejects a whitespace-only message", () => {
    expect(() => createFeedbackSchema.parse({ ...valid, message: "   " })).toThrow();
  });

  it("rejects a message over 2000 chars", () => {
    expect(() => createFeedbackSchema.parse({ ...valid, message: "x".repeat(2001) })).toThrow();
  });

  it("rejects an invalid type", () => {
    expect(() => createFeedbackSchema.parse({ ...valid, type: "RANDOM" })).toThrow();
  });

  it("accepts each feedback type", () => {
    for (const type of [FeedbackType.FEEDBACK, FeedbackType.SUPPORT, FeedbackType.BUG]) {
      expect(createFeedbackSchema.parse({ type, message: "hi" }).type).toBe(type);
    }
  });
});
