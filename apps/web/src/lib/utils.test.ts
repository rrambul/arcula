import { describe, it, expect } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("joins class names", () => {
    expect(cn("a", "b")).toBe("a b");
  });

  it("drops falsy and conditional values", () => {
    const when = (on: boolean) => on && "b";
    expect(cn("a", when(false), undefined, null, "c")).toBe("a c");
  });

  it("merges conflicting Tailwind classes so the last one wins", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
    expect(cn("text-sm", "text-lg")).toBe("text-lg");
  });

  it("supports clsx object syntax", () => {
    expect(cn("base", { active: true, hidden: false })).toBe("base active");
  });
});
