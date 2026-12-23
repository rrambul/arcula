import type { NextConfig } from "next";

/**
 * Barrel-heavy packages whose imports Next should optimize
 * (`experimental.optimizePackageImports`) so only the modules actually used are
 * bundled. Consumed by `next.config.ts`; kept here as a typed, testable source
 * module rather than inline config.
 */
export const OPTIMIZED_PACKAGE_IMPORTS = ["@tabler/icons-react", "recharts"] as const;

/** How long the /api rewrite waits for the API before it aborts the request. */
export const PROXY_TIMEOUT_MS = 10 * 60_000;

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
  // The rewrite in next.config.ts proxies /api to the API, and Next cuts a
  // proxied request off at 30 s by default. One chat answer can take several
  // model calls, and a local model needs minutes on modest hardware (the API
  // allows 5 minutes per call), so the browser saw "couldn't answer" while the
  // API was still working. Ten minutes bounds a stuck request without cutting
  // a slow one.
  proxyTimeout: PROXY_TIMEOUT_MS,
} satisfies NextConfig["experimental"];
