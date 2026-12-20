import type { NextConfig } from "next";

/**
 * Barrel-heavy packages whose imports Next should optimize
 * (`experimental.optimizePackageImports`) so only the modules actually used are
 * bundled. Consumed by `next.config.ts`; kept here as a typed, testable source
 * module rather than inline config.
 */
export const OPTIMIZED_PACKAGE_IMPORTS = ["@tabler/icons-react", "recharts"] as const;

/** `experimental` in `next.config.ts`, kept here so it is typed and tested. */
export const EXPERIMENTAL_CONFIG = {
  optimizePackageImports: [...OPTIMIZED_PACKAGE_IMPORTS],
  // Off. In `next dev` the DevTools segment explorer wraps each layout in a
  // client `SegmentViewNode` that renders `[marker, layout]`. Now and then,
  // depending on timing, React hydrates the layout under it without that
  // pair's tree fork, so every `useId` in the layout and its pages differs from
  // the server's: InfoHint's `aria-describedby` was the one that showed it. A
  // production build renders no such node.
  devtoolSegmentExplorer: false,
} satisfies NextConfig["experimental"];
