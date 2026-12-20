import { describe, expect, it } from "vitest";
import { GUIDES, getGuide, guideContent } from "./guides";

const VALID_SECTIONS = ["overview", "money", "plan", "setup"];

describe("getGuide", () => {
  it("returns an entry for a known id", () => {
    const entry = getGuide("transactions");
    expect(entry).toBeDefined();
    expect(entry?.id).toBe("transactions");
  });

  it("returns undefined for a bogus id", () => {
    expect(getGuide("does-not-exist")).toBeUndefined();
  });
});

describe("guideContent", () => {
  it("returns the pt content for the pt locale", () => {
    const entry = getGuide("transactions")!;
    expect(guideContent(entry, "pt")).toBe(entry.pt);
    expect(guideContent(entry, "pt").title).toBe("Transações");
  });

  it("returns the en content for the en locale", () => {
    const entry = getGuide("transactions")!;
    expect(guideContent(entry, "en")).toBe(entry.en);
    expect(guideContent(entry, "en").title).toBe("Transactions");
  });
});

describe("GUIDES registry", () => {
  it("has at least one entry", () => {
    expect(GUIDES.length).toBeGreaterThan(0);
  });

  it("has unique ids", () => {
    const ids = GUIDES.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  for (const entry of GUIDES) {
    describe(`entry "${entry.id}"`, () => {
      it("has a valid section", () => {
        expect(VALID_SECTIONS).toContain(entry.section);
      });

      for (const locale of ["en", "pt"] as const) {
        it(`has non-empty title/purpose/keyActions in ${locale}`, () => {
          const content = guideContent(entry, locale);
          expect(content.title.trim().length).toBeGreaterThan(0);
          expect(content.purpose.trim().length).toBeGreaterThan(0);
          expect(content.keyActions.length).toBeGreaterThan(0);
          for (const action of content.keyActions) {
            expect(action.trim().length).toBeGreaterThan(0);
          }
        });
      }
    });
  }
});
