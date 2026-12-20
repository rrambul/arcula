import { describe, it, expect } from "vitest";
import { CHANGELOG, nextVersion, releaseKind } from "./changelog-data";
import pkg from "../../../package.json";

/**
 * The day the semantic-bump rule took effect. Entries before it ran on an older
 * convention (and drifted: 0.2.52 stayed frozen for 21 straight releases while
 * only the beta counter moved), so the rule is only enforced from here on.
 */
const SCHEME_ADOPTED = "2026-08-25";

interface Version {
  major: number;
  minor: number;
  patch: number;
  /** Infinity for a final release, so it sorts above every one of its betas. */
  beta: number;
}

function parseVersion(version: string): Version {
  const m = /^(\d+)\.(\d+)\.(\d+)(?:-beta\.(\d+))?$/.exec(version);
  if (!m) throw new Error(`Unparseable version: ${version}`);
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    beta: m[4] ? Number(m[4]) : Infinity,
  };
}

/** Negative when `a` is older than `b`, as semver orders them. */
function compare(a: Version, b: Version): number {
  return a.major - b.major || a.minor - b.minor || a.patch - b.patch || a.beta - b.beta;
}

describe("changelog ↔ app version", () => {
  it("newest changelog entry matches the web package version", () => {
    // Enforces the release convention: bump apps/web/package.json and prepend a
    // matching changelog entry together.
    expect(CHANGELOG[0]?.version).toBe(pkg.version);
  });

  it("never repeats or walks back a version", () => {
    for (let i = 0; i < CHANGELOG.length - 1; i++) {
      const newer = parseVersion(CHANGELOG[i]!.version);
      const older = parseVersion(CHANGELOG[i + 1]!.version);
      expect(
        compare(newer, older),
        `${CHANGELOG[i]!.version} does not sort above ${CHANGELOG[i + 1]!.version}`,
      ).toBeGreaterThan(0);
    }
  });

  it("bumps every release by the rule for what it ships", () => {
    for (let i = 0; i < CHANGELOG.length - 1; i++) {
      const entry = CHANGELOG[i]!;
      if (entry.date < SCHEME_ADOPTED) continue;
      // Leaving beta is a deliberate, hand-made call; the rule stops there.
      if (parseVersion(entry.version).beta === Infinity) continue;

      const previous = CHANGELOG[i + 1]!.version;
      const kind = releaseKind(entry.items);
      expect(entry.version, `wrong bump from ${previous} for a ${kind} release`).toBe(
        nextVersion(previous, kind),
      );
    }
  });

  it("is ordered newest-first with well-formed, non-empty entries", () => {
    expect(CHANGELOG.length).toBeGreaterThan(0);
    for (const entry of CHANGELOG) {
      expect(entry.version).toMatch(/^\d+\.\d+\.\d+/);
      expect(entry.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(entry.items.length).toBeGreaterThan(0);
      for (const item of entry.items) {
        expect(["added", "improved", "fixed"]).toContain(item.type);
        expect(item.en.trim().length).toBeGreaterThan(0);
        expect(item.pt.trim().length).toBeGreaterThan(0);
      }
    }
  });
});

describe("nextVersion", () => {
  it("bumps the minor and resets the patch for anything users gain", () => {
    expect(nextVersion("0.3.1-beta.1", "feature")).toBe("0.4.0-beta.1");
    expect(nextVersion("1.2.9-beta.4", "feature")).toBe("1.3.0-beta.1");
  });

  it("bumps only the patch for a release that just fixes things", () => {
    expect(nextVersion("0.3.0-beta.1", "fix")).toBe("0.3.1-beta.1");
    expect(nextVersion("1.2.9", "fix")).toBe("1.2.10-beta.1");
  });

  it("restarts the counter, however far the last one ran", () => {
    expect(nextVersion("0.2.52-beta.21", "feature")).toBe("0.3.0-beta.1");
    expect(nextVersion("0.2.52-beta.21", "fix")).toBe("0.2.53-beta.1");
  });

  it("rejects a version it cannot read", () => {
    expect(() => nextVersion("beta", "fix")).toThrow(/Unparseable/);
  });
});

describe("releaseKind", () => {
  it("calls anything users gain a feature release", () => {
    expect(releaseKind([{ type: "added", en: "a", pt: "a" }])).toBe("feature");
    expect(releaseKind([{ type: "improved", en: "a", pt: "a" }])).toBe("feature");
    expect(
      releaseKind([
        { type: "fixed", en: "a", pt: "a" },
        { type: "added", en: "b", pt: "b" },
      ]),
    ).toBe("feature");
  });

  it("calls an all-fixes release a fix release", () => {
    expect(
      releaseKind([
        { type: "fixed", en: "a", pt: "a" },
        { type: "fixed", en: "b", pt: "b" },
      ]),
    ).toBe("fix");
  });
});
