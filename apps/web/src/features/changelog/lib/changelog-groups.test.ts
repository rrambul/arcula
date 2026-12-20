import { describe, it, expect } from "vitest";
import type { ChangelogEntry } from "../changelog-data";
import { groupItemsByType, groupReleasesByMonth, releaseDate } from "./changelog-groups";

const release = (version: string, date: string): ChangelogEntry => ({
  version,
  date,
  items: [{ type: "fixed", en: "x", pt: "x" }],
});

describe("groupReleasesByMonth", () => {
  it("puts the releases of one month together, newest month first", () => {
    const groups = groupReleasesByMonth([
      release("0.3.0", "2026-12-15"),
      release("0.2.1", "2026-12-02"),
      release("0.2.0", "2026-11-30"),
    ]);
    expect(groups.map((g) => g.month)).toEqual(["2026-12", "2026-11"]);
    expect(groups[0]!.releases.map((r) => r.version)).toEqual(["0.3.0", "0.2.1"]);
    expect(groups[1]!.releases.map((r) => r.version)).toEqual(["0.2.0"]);
  });

  it("returns nothing for no releases", () => {
    expect(groupReleasesByMonth([])).toEqual([]);
  });
});

describe("groupItemsByType", () => {
  it("lists new, then improved, then fixed, and skips empty types", () => {
    const groups = groupItemsByType([
      { type: "fixed", en: "f", pt: "f" },
      { type: "added", en: "a1", pt: "a1" },
      { type: "added", en: "a2", pt: "a2" },
    ]);
    expect(groups.map((g) => g.type)).toEqual(["added", "fixed"]);
    expect(groups[0]!.items.map((i) => i.en)).toEqual(["a1", "a2"]);
  });
});

describe("releaseDate", () => {
  it("lands on the same calendar day in UTC", () => {
    expect(releaseDate("2026-12-01").toISOString()).toBe("2026-12-01T12:00:00.000Z");
  });
});
