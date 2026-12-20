import { describe, it, expect } from "vitest";
import { legalSectionId, splitOnEmail } from "./legal-text";

describe("splitOnEmail", () => {
  it("keeps a paragraph without the email as one text part", () => {
    expect(splitOnEmail("No contact here.", "a@b.co")).toEqual([
      { kind: "text", text: "No contact here." },
    ]);
  });

  it("splits the email out of the middle of a sentence", () => {
    expect(splitOnEmail("Write to a@b.co today.", "a@b.co")).toEqual([
      { kind: "text", text: "Write to " },
      { kind: "email", email: "a@b.co" },
      { kind: "text", text: " today." },
    ]);
  });

  it("links every mention, with no empty text parts", () => {
    expect(splitOnEmail("a@b.co or a@b.co", "a@b.co")).toEqual([
      { kind: "email", email: "a@b.co" },
      { kind: "text", text: " or " },
      { kind: "email", email: "a@b.co" },
    ]);
  });
});

describe("legalSectionId", () => {
  it("numbers sections from 1", () => {
    expect(legalSectionId(0)).toBe("section-1");
    expect(legalSectionId(12)).toBe("section-13");
  });
});
