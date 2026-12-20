import { describe, it, expect } from "vitest";
import { SETTINGS_SECTIONS, settingsSectionsFor } from "./settings-sections";

describe("settingsSectionsFor", () => {
  it("gives an admin every section, Users included", () => {
    expect(settingsSectionsFor(true)).toEqual(SETTINGS_SECTIONS);
    expect(settingsSectionsFor(true).map((s) => s.id)).toContain("users");
  });

  it("drops the admin-only sections for everyone else, keeping the order", () => {
    const ids = settingsSectionsFor(false).map((s) => s.id);
    expect(ids).not.toContain("users");
    expect(ids).toEqual(SETTINGS_SECTIONS.filter((s) => !s.adminOnly).map((s) => s.id));
    expect(ids).toContain("devices");
  });
});

describe("settingsSectionsFor stability", () => {
  it("answers the same array each time, so the nav does not re-observe on every render", () => {
    expect(settingsSectionsFor(false)).toBe(settingsSectionsFor(false));
  });
});
