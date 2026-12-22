import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { TOURS } from "./tour-content";

/**
 * TOURS is branch-free data, so importing it already reports 100% coverage while
 * asserting nothing. What actually breaks the tour is content drift: a step added
 * to `en` but not `pt` (the engine indexes both by the same stepIndex), or an
 * `anchor` that no longer matches a `data-tour` attribute — which downgrades the
 * coachmark to a centered card with no visible fallback.
 */

const tourEntries = Object.entries(TOURS);

/** Every non-test source file in the app, as [path, contents]. */
function readSourceTree(dir: string, out: [string, string][] = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      readSourceTree(path, out);
    } else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
      out.push([path, readFileSync(path, "utf8")]);
    }
  }
  return out;
}

const sources = readSourceTree("src");

/** The tour engine itself builds `[data-tour="..."]` selectors; it renders none. */
const TOUR_MODULE = join("guides", "tour");

/** Anchors written straight into the markup: `data-tour="import-upload"`. */
const literalAnchors = new Set<string>();
for (const [path, contents] of sources) {
  if (path.includes(TOUR_MODULE)) continue;
  for (const match of contents.matchAll(/data-tour=["']([^"']+)["']/g)) {
    const anchor = match[1];
    if (anchor) literalAnchors.add(anchor);
  }
}

/**
 * A few anchors reach the DOM through a prop (`firstRowTour="installments-card"`
 * -> `data-tour={firstRowTour}`), so a literal-attribute scan alone would call
 * them dead. Treat an anchor as wired when some file that renders a `data-tour`
 * binding also contains the anchor as a quoted string — the tour module itself
 * doesn't count, or every anchor would trivially pass.
 */
function isWired(anchor: string): boolean {
  if (literalAnchors.has(anchor)) return true;
  const quoted = `"${anchor}"`;
  return sources.some(
    ([path, contents]) =>
      !path.includes(TOUR_MODULE) && contents.includes("data-tour") && contents.includes(quoted),
  );
}

describe("TOURS content", () => {
  it("keys each tour by its own id", () => {
    expect(tourEntries.map(([key, tour]) => [key, tour.id])).toEqual(
      tourEntries.map(([key]) => [key, key]),
    );
  });

  it.each(tourEntries)("%s: en and pt run the same steps in the same order", (_id, tour) => {
    // The engine holds one stepIndex across a locale switch, so a step present in
    // one language and not the other silently shifts every later coachmark.
    expect(tour.pt.steps.length).toBe(tour.en.steps.length);
    expect(tour.pt.steps.map((step) => step.anchor)).toEqual(
      tour.en.steps.map((step) => step.anchor),
    );
    expect(tour.pt.steps.map((step) => step.placement)).toEqual(
      tour.en.steps.map((step) => step.placement),
    );
  });

  it.each(tourEntries)("%s: writes a title and a body for every step", (_id, tour) => {
    const blank = [...tour.en.steps, ...tour.pt.steps]
      .filter((step) => !step.title.trim() || !step.body.trim())
      .map((step) => step.title || step.body);

    expect(blank).toEqual([]);
  });

  it("anchors every step to a data-tour attribute that exists in the app", () => {
    const anchors = tourEntries.flatMap(([, tour]) =>
      [...tour.en.steps, ...tour.pt.steps].flatMap((step) => step.anchor ?? []),
    );

    expect(anchors.filter((anchor) => !isWired(anchor))).toEqual([]);
    // Guard the guard: if the scan stopped finding attributes it would pass empty.
    expect(literalAnchors.size).toBeGreaterThan(0);
  });

  it("leaves no data-tour attribute in the app that no tour points at", () => {
    const referenced = new Set(
      tourEntries.flatMap(([, tour]) => tour.en.steps.flatMap((step) => step.anchor ?? [])),
    );

    expect([...literalAnchors].filter((anchor) => !referenced.has(anchor))).toEqual([]);
  });

  it("gives the import tour as many steps as the import page's stepper shows", () => {
    // The page numbers three steps (choose, review, import); a tour reading
    // "Step 1 of 4" next to it read as a different, longer flow.
    const stepper = readFileSync(
      join("src", "features", "import", "components", "import-steps.tsx"),
      "utf8",
    );
    const steps = /const STEPS = \[([^\]]*)\]/
      .exec(stepper)?.[1]
      ?.split(",")
      .filter((s) => s.trim());
    expect(steps).toHaveLength(3);
    expect(TOURS.import!.en.steps).toHaveLength(steps!.length);
  });
});
