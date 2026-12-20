import { describe, it, expect } from "vitest";
import { EXPERIMENTAL_CONFIG, OPTIMIZED_PACKAGE_IMPORTS } from "./build-config";

describe("OPTIMIZED_PACKAGE_IMPORTS", () => {
  it("optimizes the barrel-heavy icon and chart packages", () => {
    expect(OPTIMIZED_PACKAGE_IMPORTS).toContain("@tabler/icons-react");
    expect(OPTIMIZED_PACKAGE_IMPORTS).toContain("recharts");
  });

  it("has no duplicate entries", () => {
    expect(new Set(OPTIMIZED_PACKAGE_IMPORTS).size).toBe(OPTIMIZED_PACKAGE_IMPORTS.length);
  });
});

describe("EXPERIMENTAL_CONFIG", () => {
  it("optimizes the barrel-heavy packages", () => {
    expect(EXPERIMENTAL_CONFIG.optimizePackageImports).toEqual([...OPTIMIZED_PACKAGE_IMPORTS]);
  });

  it("turns off the dev segment explorer, whose wrapper broke useId hydration", () => {
    expect(EXPERIMENTAL_CONFIG.devtoolSegmentExplorer).toBe(false);
  });
});
