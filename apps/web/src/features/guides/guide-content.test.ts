import { describe, it, expect } from "vitest";
import { GUIDES, type GuideContent } from "./guide-content";

/** The 15 features the learning layer covers. */
const FEATURE_KEYS = [
  "dashboard",
  "transactions",
  "creditCards",
  "installments",
  "investments",
  "funds",
  "budgets",
  "wishlist",
  "purchaseLists",
  "categories",
  "import",
  "assistant",
  "review",
  "projection",
  "settings",
] as const;

function assertContent(label: string, content: GuideContent) {
  it(`${label}: has a non-empty title`, () => {
    expect(content.title.trim().length).toBeGreaterThan(0);
  });

  it(`${label}: has a non-empty purpose`, () => {
    expect(content.purpose.trim().length).toBeGreaterThan(0);
  });

  // The Learn hub shows the summary whole; a long one would be cut mid-sentence.
  it(`${label}: has a short summary for the Learn hub`, () => {
    expect(content.summary.trim().length).toBeGreaterThan(0);
    expect(content.summary.length).toBeLessThanOrEqual(90);
  });

  it(`${label}: has at least 3 non-empty keyActions`, () => {
    expect(content.keyActions.length).toBeGreaterThanOrEqual(3);
    for (const action of content.keyActions) {
      expect(action.trim().length).toBeGreaterThan(0);
    }
  });

  // People skip long help. These limits keep every guide readable at a glance.
  it(`${label}: stays short`, () => {
    expect(content.purpose.length).toBeLessThanOrEqual(110);
    expect(content.keyActions.length).toBeLessThanOrEqual(4);
    for (const action of content.keyActions) expect(action.length).toBeLessThanOrEqual(90);
    expect(content.tips?.length ?? 0).toBeLessThanOrEqual(3);
    for (const tip of content.tips ?? []) expect(tip.length).toBeLessThanOrEqual(100);
    expect(content.faqs?.length ?? 0).toBeLessThanOrEqual(2);
    for (const faq of content.faqs ?? []) {
      expect(faq.q.length).toBeLessThanOrEqual(60);
      expect(faq.a.length).toBeLessThanOrEqual(170);
    }
  });

  it(`${label}: has at least 2 non-empty suggestedQuestions`, () => {
    expect(content.suggestedQuestions?.length ?? 0).toBeGreaterThanOrEqual(2);
    for (const question of content.suggestedQuestions ?? []) {
      expect(question.trim().length).toBeGreaterThan(0);
    }
  });
}

describe("GUIDES registry", () => {
  it("covers all feature keys", () => {
    for (const key of FEATURE_KEYS) {
      expect(GUIDES[key], `missing guide for "${key}"`).toBeDefined();
    }
  });

  it("has no unexpected extra keys", () => {
    expect(Object.keys(GUIDES).sort()).toEqual([...FEATURE_KEYS].sort());
  });

  for (const key of FEATURE_KEYS) {
    const entry = GUIDES[key]!;

    describe(key, () => {
      it("id matches its registry key", () => {
        expect(entry.id).toBe(key);
      });

      it("has an icon and a route", () => {
        expect(entry.icon).toBeTruthy();
        expect(entry.route.startsWith("/")).toBe(true);
      });

      assertContent("en", entry.en);
      assertContent("pt", entry.pt);
    });
  }
});
